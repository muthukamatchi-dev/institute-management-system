package com.institute.service;

import com.institute.model.InstituteSetting;
import com.institute.model.Student;
import com.institute.model.ScheduledClass;
import com.institute.repository.InstituteSettingRepository;
import com.institute.repository.ScheduledClassRepository;
import com.institute.repository.StudentRepository;
import com.institute.tenant.TenantContext;
import jakarta.mail.*;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Properties;
import java.util.concurrent.CompletableFuture;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private final InstituteSettingRepository settingRepo;
    private final StudentRepository studentRepo;
    private final ScheduledClassRepository scheduledClassRepo;

    public EmailService(InstituteSettingRepository settingRepo, StudentRepository studentRepo, ScheduledClassRepository scheduledClassRepo) {
        this.settingRepo = settingRepo;
        this.studentRepo = studentRepo;
        this.scheduledClassRepo = scheduledClassRepo;
    }

    /**
     * Send email asynchronously using the current tenant's SMTP configuration.
     */
    public CompletableFuture<Boolean> sendEmailAsync(String to, String subject, String htmlContent) {
        String currentTenant = TenantContext.getTenantId();
        return CompletableFuture.supplyAsync(() -> {
            try {
                TenantContext.setTenantId(currentTenant);
                return sendEmail(to, subject, htmlContent);
            } catch (Exception e) {
                log.error("Failed to send async email to {}: {}", to, e.getMessage(), e);
                return false;
            } finally {
                TenantContext.clear();
            }
        });
    }

    /**
     * Send email synchronously using current tenant's SMTP settings.
     */
    public boolean sendEmail(String to, String subject, String htmlContent) {
        if (to == null || to.trim().isEmpty()) {
            log.warn("Cannot send email: recipient address is empty");
            return false;
        }

        InstituteSetting settings = getTenantSettings();
        if (settings == null) {
            log.warn("Cannot send email: No institute settings found");
            return false;
        }

        if (settings.getEnableSmtp() == null || settings.getEnableSmtp() != 1) {
            log.info("Automated SMTP emails are disabled in settings (enable_smtp != 1). Skipping email to {}", to);
            return false;
        }

        return sendWithConfig(settings, to, subject, htmlContent);
    }

    /**
     * Core SMTP dispatcher using Jakarta Mail.
     */
    public boolean sendWithConfig(InstituteSetting settings, String to, String subject, String htmlContent) {
        String host = settings.getSmtpHost();
        Integer port = settings.getSmtpPort();
        String username = settings.getSmtpUsername();
        String password = settings.getSmtpPassword();
        String fromEmail = settings.getSmtpFromEmail();
        String fromName = settings.getSmtpFromName();
        String encryption = settings.getSmtpEncryption();

        if (host == null || host.trim().isEmpty() || username == null || username.trim().isEmpty() || password == null || password.trim().isEmpty()) {
            log.warn("Cannot send email: SMTP credentials (host/username/password) are incomplete");
            throw new IllegalStateException("SMTP credentials (host/username/password) are incomplete in institute settings");
        }

        if (port == null || port <= 0) {
            port = "SSL".equalsIgnoreCase(encryption) ? 465 : 587;
        }

        if (fromEmail == null || fromEmail.trim().isEmpty()) {
            fromEmail = username;
        }
        if (fromName == null || fromName.trim().isEmpty()) {
            fromName = settings.getInstituteName() != null ? settings.getInstituteName() : "LearnNexa Institute";
        }

        try {
            Properties props = new Properties();
            props.put("mail.smtp.host", host);
            props.put("mail.smtp.port", String.valueOf(port));
            props.put("mail.smtp.auth", "true");
            props.put("mail.smtp.connectiontimeout", "10000");
            props.put("mail.smtp.timeout", "15000");

            props.put("mail.smtp.ssl.trust", "*");

            if ("SSL".equalsIgnoreCase(encryption) || port == 465) {
                props.put("mail.smtp.ssl.enable", "true");
                props.put("mail.smtp.socketFactory.port", String.valueOf(port));
                props.put("mail.smtp.socketFactory.class", "javax.net.ssl.SSLSocketFactory");
                props.put("mail.smtp.socketFactory.fallback", "false");
            } else if ("TLS".equalsIgnoreCase(encryption) || port == 587) {
                props.put("mail.smtp.starttls.enable", "true");
                props.put("mail.smtp.starttls.required", "true");
                props.put("mail.smtp.ssl.protocols", "TLSv1.2 TLSv1.3");
            }

            final String authUser = username.trim();
            String cleanPassword = password.trim();
            if (host.toLowerCase().contains("gmail.com") && cleanPassword.contains(" ")) {
                cleanPassword = cleanPassword.replace(" ", "");
            }
            final String authPass = cleanPassword;

            Session session = Session.getInstance(props, new Authenticator() {
                @Override
                protected PasswordAuthentication getPasswordAuthentication() {
                    return new PasswordAuthentication(authUser, authPass);
                }
            });

            MimeMessage message = new MimeMessage(session);
            message.setFrom(new InternetAddress(fromEmail, fromName, "UTF-8"));
            message.setRecipients(Message.RecipientType.TO, InternetAddress.parse(to.trim()));
            message.setSubject(subject, "UTF-8");
            message.setContent(htmlContent, "text/html; charset=UTF-8");

            Transport.send(message);
            log.info("Successfully sent SMTP email to {} with subject '{}'", to, subject);
            return true;
        } catch (Exception e) {
            log.error("SMTP error sending email to {}: {}", to, e.getMessage(), e);
            throw new RuntimeException("SMTP delivery failed: " + e.getMessage(), e);
        }
    }

    /**
     * Send Attendance Absence Alert asynchronously.
     */
    public void sendAttendanceAbsenceAlert(Student student, ScheduledClass sc, String date, String remarks) {
        String currentTenant = TenantContext.getTenantId();
        CompletableFuture.runAsync(() -> {
            try {
                TenantContext.setTenantId(currentTenant);
                sendAttendanceAbsenceAlertSync(student, sc, date, remarks);
            } catch (Exception e) {
                log.error("Failed to send async absence alert for student {}: {}", student != null ? student.getId() : "null", e.getMessage(), e);
            } finally {
                TenantContext.clear();
            }
        });
    }

    /**
     * Send Attendance Absence Alert synchronously.
     */
    public boolean sendAttendanceAbsenceAlertSync(Student student, ScheduledClass sc, String date, String remarks) {
        if (student == null || student.getEmail() == null || student.getEmail().trim().isEmpty()) {
            log.info("Student {} does not have an email registered. Skipping absence alert.", student != null ? student.getName() : "Unknown");
            return false;
        }

        InstituteSetting settings = getTenantSettings();
        if (settings == null || settings.getEnableSmtp() == null || settings.getEnableSmtp() != 1) {
            log.info("SMTP disabled. Skipping absence email for student {}", student.getName());
            return false;
        }

        String triggers = settings.getSmtpTriggers();
        if (triggers == null || !triggers.toLowerCase().contains("attendance")) {
            log.info("Attendance absence alerts trigger is disabled in SMTP triggers ({}).", triggers);
            return false;
        }

        String instituteName = settings.getInstituteName() != null && !settings.getInstituteName().trim().isEmpty()
                ? settings.getInstituteName()
                : (settings.getName() != null ? settings.getName() : "Institute");

        String className = sc != null && sc.getTopic() != null ? sc.getTopic() : "Scheduled Session";
        String studentName = student.getName();
        String regNo = student.getRegNumber() != null ? student.getRegNumber() : "STU-" + student.getId();

        String subject = "Attendance Notice: " + studentName + " marked ABSENT (" + regNo + ") - " + instituteName;

        String template = """
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
                .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
                .header { background: linear-gradient(135deg, #e11d48, #be123c); padding: 30px; text-align: center; color: white; }
                .header h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
                .header p { margin: 5px 0 0; font-size: 13px; opacity: 0.9; }
                .badge { display: inline-block; background: rgba(255,255,255,0.2); padding: 4px 12px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; margin-top: 10px; }
                .content { padding: 30px; }
                .alert-box { background: #fff1f2; border-left: 4px solid #f43f5e; padding: 16px; border-radius: 8px; margin-bottom: 24px; }
                .alert-box p { margin: 0; color: #9f1239; font-size: 14px; font-weight: 600; }
                .details-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
                .details-table td { padding: 12px 10px; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
                .details-table td.label { font-weight: 700; color: #64748b; width: 40%; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px; }
                .details-table td.val { font-weight: 800; color: #0f172a; }
                .status-absent { display: inline-block; background: #ffe4e6; color: #e11d48; padding: 3px 10px; border-radius: 6px; font-size: 12px; font-weight: 800; }
                .footer { background: #f8fafc; padding: 20px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>{{INSTITUTE_NAME}}</h1>
                  <p>Daily Student Attendance Notification</p>
                  <div class="badge">Absence Alert</div>
                </div>
                <div class="content">
                  <div class="alert-box">
                    <p>⚠️ Dear Student / Parent, this is to inform you that <strong>{{STUDENT_NAME}}</strong> was recorded as <strong>ABSENT</strong> for today's session.</p>
                  </div>
                  <table class="details-table">
                    <tr>
                      <td class="label">Student Name</td>
                      <td class="val">{{STUDENT_NAME}}</td>
                    </tr>
                    <tr>
                      <td class="label">Registration / Roll No</td>
                      <td class="val">{{REG_NO}}</td>
                    </tr>
                    <tr>
                      <td class="label">Date</td>
                      <td class="val">{{DATE}}</td>
                    </tr>
                    <tr>
                      <td class="label">Session / Topic</td>
                      <td class="val">{{CLASS_NAME}}</td>
                    </tr>
                    <tr>
                      <td class="label">Attendance Status</td>
                      <td class="val"><span class="status-absent">ABSENT</span></td>
                    </tr>
                  </table>
                  <p style="font-size: 12px; color: #64748b; line-height: 1.6; margin: 0;">
                    If this absence was unexpected or marked in error, please contact the institute office as soon as possible.
                  </p>
                </div>
                <div class="footer">
                  This is an automated notification from {{INSTITUTE_NAME}} Attendance System.<br>
                  Please do not reply directly to this email.
                </div>
              </div>
            </body>
            </html>
            """;

        String html = template
                .replace("{{INSTITUTE_NAME}}", instituteName)
                .replace("{{STUDENT_NAME}}", studentName)
                .replace("{{REG_NO}}", regNo)
                .replace("{{DATE}}", date)
                .replace("{{CLASS_NAME}}", className);
        return sendWithConfig(settings, student.getEmail(), subject, html);
    }

    /**
     * Send Attendance Absence Alert by Student ID directly.
     */
    public boolean sendAttendanceAbsenceAlertByStudentId(Long studentId, Long classId, String date, String remarks) {
        if (studentId == null) return false;
        Student student = studentRepo.findById(studentId).orElse(null);
        if (student == null) {
            log.warn("Cannot send absence alert: Student ID {} not found", studentId);
            return false;
        }
        ScheduledClass sc = classId != null ? scheduledClassRepo.findById(classId).orElse(null) : null;
        return sendAttendanceAbsenceAlertSync(student, sc, date, remarks);
    }

    /**
     * Send test email to verify SMTP credentials.
     */
    public boolean sendTestEmail(String recipient) {
        InstituteSetting settings = getTenantSettings();
        if (settings == null) {
            throw new RuntimeException("No institute settings found");
        }
        String to = recipient;
        if (to == null || to.trim().isEmpty()) {
            to = settings.getSmtpFromEmail();
            if (to == null || to.trim().isEmpty()) {
                to = settings.getSmtpUsername();
            }
        }
        if (to == null || to.trim().isEmpty()) {
            throw new RuntimeException("No recipient email specified and no sender email found in SMTP settings");
        }

        String instituteName = settings.getInstituteName() != null ? settings.getInstituteName() : "LearnNexa Institute";
        String subject = "LearnNexa SMTP Verification - " + instituteName;
        String template = """
            <!DOCTYPE html>
            <html>
            <body style="font-family: Arial, sans-serif; background: #f8fafc; padding: 20px;">
              <div style="max-width: 500px; margin: auto; background: white; border-radius: 12px; padding: 24px; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
                <h2 style="color: #10b981; margin-top: 0;">✅ SMTP Connection Verified!</h2>
                <p>Hello,</p>
                <p>Your custom SMTP email server settings are working properly for <strong>{{INSTITUTE_NAME}}</strong>.</p>
                <div style="background: #f1f5f9; padding: 12px; border-radius: 8px; font-size: 13px; margin: 16px 0;">
                  <strong>Host:</strong> {{HOST}}<br>
                  <strong>Port:</strong> {{PORT}}<br>
                  <strong>Protocol:</strong> {{PROTOCOL}}<br>
                  <strong>Sender:</strong> {{SENDER}}
                </div>
                <p style="font-size: 12px; color: #64748b;">Automated attendance absence notifications and email alerts will now be dispatched seamlessly.</p>
              </div>
            </body>
            </html>
            """;

        String html = template
                .replace("{{INSTITUTE_NAME}}", instituteName)
                .replace("{{HOST}}", settings.getSmtpHost() != null ? settings.getSmtpHost() : "")
                .replace("{{PORT}}", String.valueOf(settings.getSmtpPort()))
                .replace("{{PROTOCOL}}", settings.getSmtpEncryption() != null ? settings.getSmtpEncryption() : "SSL")
                .replace("{{SENDER}}", settings.getSmtpFromEmail() != null ? settings.getSmtpFromEmail() : "");
        return sendWithConfig(settings, to, subject, html);
    }

    private InstituteSetting getTenantSettings() {
        String currentTenant = TenantContext.getTenantId();
        if (currentTenant != null && !currentTenant.isEmpty()) {
            var opt = settingRepo.findByTenantId(currentTenant);
            if (opt.isPresent()) return opt.get();
        }
        var all = settingRepo.findAll();
        return all.isEmpty() ? null : all.get(all.size() - 1);
    }
}

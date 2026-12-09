/**
 * LearnNexa Production Bundle Script
 * 
 * 1. Compiles the Angular frontend into optimized production chunks (HTML, CSS, JS).
 * 2. Copies all output files directly into the Spring Boot backend's static resources:
 *    `backend/src/main/resources/static/`
 * 
 * Result:
 * The frontend is permanently embedded into the backend. Whenever the backend runs,
 * the entire website and all its chunks are served directly without running `npm run start`!
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const frontendRoot = path.resolve(__dirname, '..');
const distDir = path.resolve(frontendRoot, 'dist', 'institute-demo', 'browser');
const backendStaticDir = path.resolve(frontendRoot, '..', 'backend', 'src', 'main', 'resources', 'static');

console.log('====================================================');
console.log('🚀 Step 1: Compiling Angular Production Bundle...');
console.log('====================================================\n');

try {
  execSync('npx ng build', {
    cwd: frontendRoot,
    stdio: 'inherit'
  });
} catch (err) {
  console.error('\n❌ Angular build failed.');
  process.exit(1);
}

if (!fs.existsSync(distDir)) {
  console.error(`\n❌ Build output directory not found at: ${distDir}`);
  process.exit(1);
}

console.log('\n====================================================');
console.log('📦 Step 2: Syncing Chunks into Spring Boot Static Folder...');
console.log('====================================================\n');

// Ensure target directory exists and clean old files
if (fs.existsSync(backendStaticDir)) {
  fs.rmSync(backendStaticDir, { recursive: true, force: true });
}
fs.mkdirSync(backendStaticDir, { recursive: true });

// Copy all files recursively
function copyFolderRecursiveSync(source, target) {
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }

  const files = fs.readdirSync(source);
  files.forEach((file) => {
    const curSource = path.join(source, file);
    const curTarget = path.join(target, file);
    if (fs.lstatSync(curSource).isDirectory()) {
      copyFolderRecursiveSync(curSource, curTarget);
    } else {
      fs.copyFileSync(curSource, curTarget);
    }
  });
}

copyFolderRecursiveSync(distDir, backendStaticDir);

const fileCount = fs.readdirSync(backendStaticDir).length;

console.log(`✅ Successfully bundled and transferred ${fileCount} files/folders to:`);
console.log(`   📂 ${backendStaticDir}\n`);

console.log('====================================================');
console.log('🎉 BUNDLE COMPLETE! READY FOR TOMORROW & PRODUCTION');
console.log('====================================================');
console.log('Whenever the backend is running, the website is live at:');
console.log('   👉 http://localhost:8081');
console.log('   👉 http://udhayamtuition.localhost:8081');
console.log('   👉 http://[tenant].localhost:8081');
console.log('\n💡 You do NOT need to run "npm run start" anymore!');
console.log('   The Spring Boot backend serves all frontend chunks and API directly.\n');

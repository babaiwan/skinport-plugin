const terser = require('terser');
const fs = require('fs');
const path = require('path');

// 你需要压缩和混淆的文件
const filesToMinify = [
    'background.js',
    'content-script.js',
    'popup.js',
];

// 输出目录
const outputDir = 'dist';

// 创建输出目录（如果不存在）
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
}

// 压缩和混淆每个文件
filesToMinify.forEach((file) => {
    const filePath = path.join(__dirname, file);
    const outputPath = path.join(__dirname, outputDir, file);

    // 检查文件是否存在
    if (fs.existsSync(filePath)) {
        const code = fs.readFileSync(filePath, 'utf-8');

        // 使用 Terser 压缩和混淆文件
        terser.minify(code, {
            mangle: {
                // 启用混淆
                toplevel: true, // 混淆顶级作用域的变量
            },
            compress: {
                // 启用代码压缩（默认为 true）
                drop_console: true, // 删除 console.log 等调试信息
                passes: 2, // 进行两次压缩
            },
            output: {
                // 输出选项
                comments: false, // 删除注释
            },
        }).then((result) => {
            if (result.error) {
                console.error(`Error minifying ${file}:`, result.error);
            } else {
                // 确保输出目录存在
                const outputDirPath = path.dirname(outputPath);
                if (!fs.existsSync(outputDirPath)) {
                    fs.mkdirSync(outputDirPath, { recursive: true });
                }

                // 将压缩后的代码写入 dist 文件夹
                fs.writeFileSync(outputPath, result.code, 'utf-8');
                console.log(`Minified and mangled ${file} successfully.`);
            }
        }).catch((err) => {
            console.error(`Error processing ${file}:`, err);
        });
    } else {
        console.error(`File not found: ${filePath}`);
    }
});

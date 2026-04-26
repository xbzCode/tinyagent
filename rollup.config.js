import { nodeResolve } from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
// import { terser } from 'rollup-plugin-terser';
import typescript from '@rollup/plugin-typescript';
import postcss from 'rollup-plugin-postcss';
import json from '@rollup/plugin-json';

export default {
    // 入口文件
    input: 'src/index.ts',

    // 输出配置
    output: {
        dir: 'dist',
        // file: 'dist/index.js',
        // format: 'umd', // 可选: 'amd', 'cjs', 'es', 'iife', 'umd'
        // name: 'tinyAgent', // 当format为iife或umd时需提供全局变量名
        // sourcemap: true // 生成sourcemap
    },

    // 插件配置
    plugins: [
        json(),
        // 解析node_modules中的模块
        nodeResolve(),

        // 将CommonJS模块转换为ES6
        commonjs(),

        // 代码压缩
        // terser(),
        typescript(), // 处理TypeScript
        postcss({     // 处理CSS
            modules: true,
            extract: true
        }),
    ]
};

import { version as packageVersion } from "../package.json";
import readline from 'node:readline';
import { stdin, stdout } from 'node:process';
import path from "path";
import fs from "fs";
import EmbeddingRetriever from "./EmbeddingRetriever";
import MCPClient from "./MCPClient";
import Agent from "./Agent";
import { logTitle } from "./utils";
import { PROMPT } from './prompt'

import XLSX from 'xlsx';
// const model = 'Qwen3-235B-A22B'
const model = process.env.OPENAI_MODEL || 'qwen-plus'

const outPath = path.join(process.cwd(), 'output');
const TASK = PROMPT;
// const TASK1 = `生成一个EXCEL，如目录下已有同名文件，移除已存在文件，并重新生成，并写入${outPath}/data_summary.xlsx文件`;
const TASK1 = `修复单元格内容格式问题，优化结构，生成一个正确的markdown，如目录下已有同名文件，移除已存在文件，并重新生成，并写入${outPath}/data_summary.md文件`;
const fileMCP = new MCPClient("mcp-server-file", "npx", ['-y', '@modelcontextprotocol/server-filesystem', outPath]);
const excelMCP = new MCPClient("mcp-server-excel", "npx", ["--yes", "@zhiweixu/excel-mcp-server"]);


export async function main() {
    if (process.argv.includes("--version")) {
        console.log(packageVersion);
        process.exit(0);
    }
    // RAG
    const context = await retrieveContext();

    // Agent
    const agent = new Agent(model, [fileMCP, excelMCP], '', context);
    await agent.init();
    await agent.invoke(TASK+TASK1);
    await agent.close();
    // process.exit(0);  // 退出程序
}

async function retrieveContext() {
    // RAG
    // const embeddingRetriever = new EmbeddingRetriever("bge-m3-1880215680413794305");
    const embeddingRetriever = new EmbeddingRetriever(process.env.EMBEDDING_MODEL || "text-embedding-v3");
    const knowledgeDir = path.join(process.cwd(), 'knowledge');
    const files = fs.readdirSync(knowledgeDir);
    for await (const file of files) {
        if (file.endsWith('xlsx') || file.endsWith('csv')) {
            const workbook = XLSX.readFile(path.join(knowledgeDir, file));
            const content = XLSX.utils.sheet_to_csv(workbook.Sheets[workbook.SheetNames[0]]);
            await embeddingRetriever.embedDocument(content)
        } else {
            const content = fs.readFileSync(path.join(knowledgeDir, file), 'utf-8');
            await embeddingRetriever.embedDocument(content)
        }
    }

    const context = (await embeddingRetriever.retrieve(TASK1, 5)).join('\n');
    logTitle('CONTEXT');
    console.log(context);
    return context
}

main()
import { version as packageVersion } from "../package.json";
import readline from 'node:readline';
import { stdin, stdout } from 'node:process';
import path from "path";
import fs from "fs";
import EmbeddingRetriever from "./EmbeddingRetriever";
import MCPClient from "./MCPClient";
import Agent from "./Agent";
import { logTitle } from "./utils";
import * as XLSX from 'xlsx';
const rl = readline.createInterface({
    input: stdin,
    output: stdout
});
// const model = 'Qwen3-235B-A22B'
const model = process.env.OPENAI_MODEL || 'qwen-plus'
const systemPrompt = `你是一个专业严谨的文档助手。请严格基于数据集内容回答问题，当数据集中没有相关信息时，请回答："您的输入暂不支持回答"。回答时请使用以下格式：

答案：[答案内容]

[相关补充说明（如有）]

返回结束标识：[DONE]`;

const outPath = path.join(process.cwd(), 'output');
const fileMCP = new MCPClient("mcp-server-file", "npx", ['-y', '@modelcontextprotocol/server-filesystem', outPath]);

function askAI(chatPrompt?: string) {
    rl.question('>', async (prompt) => {
        try {
            if (chatPrompt) {
                prompt = chatPrompt
            }
            // RAG
            const context = await retrieveContext(prompt);

            // Agent
            const agent = new Agent(model, [fileMCP], systemPrompt, context);
            await agent.init();
            await agent.invoke(prompt);
            await agent.close();
            setTimeout(() => {
                askAI();
            }, 2000);
        } catch (error) {
            console.error(error);
            rl.close();  // 关闭接口
        }
    });
}
export function main(chatPrompt?: string) {
    if (process.argv.includes("--version")) {
        console.log(packageVersion);
        process.exit(0);
    }
    // 监听 Ctrl+C 事件
    rl.on('SIGINT', () => {
        console.log('\n收到 Ctrl+C，执行清理操作...');
        rl.close();  // 关闭 readline 接口
        process.exit(0);  // 退出程序
    });
    askAI(chatPrompt)
}

async function retrieveContext(prompt: string) {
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
    const context = (await embeddingRetriever.retrieve(prompt, 3)).join('\n');
    logTitle('CONTEXT');
    console.log(context);
    return context
}

main()
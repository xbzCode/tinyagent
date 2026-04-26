import { logTitle } from "./utils";
import VectorStore from "./VectorStore";
import 'dotenv/config';
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";

// 导出一个默认的EmbeddingRetriever类
export default class EmbeddingRetriever {
    // 嵌入模型
    private embeddingModel: string;
    // 向量存储
    private vectorStore: VectorStore;

    // 构造函数，传入嵌入模型
    constructor(embeddingModel: string) {
        this.embeddingModel = embeddingModel;
        this.vectorStore = new VectorStore();
    }

    // 异步嵌入文档
    async embedDocument(document: string) {

        logTitle('EMBEDDING DOCUMENT');
        // 将大文件分块
        const text = await this.processLargeFile(document);

        let embeddings: number[][] = [];
        for (const chunk of text) {

            const embedding = await this.embed(chunk);
            embeddings.push(embedding);

            // 将嵌入结果添加到向量存储中
            this.vectorStore.addEmbedding(embedding, chunk);

            process.stdout.clearLine(0);  // 清除当前行
            process.stdout.cursorTo(0);  // 光标回到行首
            process.stdout.write(`进度：${embeddings.length} / ${text.length} ${(embeddings.length / text.length * 100).toFixed(2) + '%'}\r`);

            if (embeddings.length === text.length) {
                // 返回嵌入结果
                return await embeddings;
            }

        }
    }
    // 读取大文件并分块
    async processLargeFile(document: string) {
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: 5000,
            chunkOverlap: 200,
            separators: ["\n\n", "\n", "。", "！", "？", "\\.\\s+", "!\\s+", "\\?\\s+"]
        });

        return await splitter.splitText(document);
    };



    // 异步嵌入查询
    async embedQuery(query: string) {
        // 打印日志标题
        logTitle('EMBEDDING QUERY');
        // 调用embed方法嵌入查询
        const embedding = await this.embed(query);
        // 返回嵌入结果
        return embedding;
    }
    // 基于词频的简单向量化（无语义）
    // 私有异步嵌入方法
    private async embed(document: string): Promise<number[]> {
        return new Promise<number[]>(async (resolve, reject) => {
            try {
                // 发送POST请求，获取嵌入结果
                const response = await fetch(`${process.env.EMBEDDING_BASE_URL}/embeddings`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${process.env.EMBEDDING_KEY}`,
                    },
                    body: JSON.stringify({
                        model: this.embeddingModel,
                        input: document,
                        encoding_format: 'float',
                    }),
                });
                // 解析响应数据
                const data = await response.json();
                // // 打印嵌入结果
                // console.log(data.data[0].embedding);
                // 返回嵌入结果
                resolve(data.data[0].embedding);
                return data.data[0].embedding;
            } catch (error) {
                console.error('Error:', error);
                reject(error);
                throw error
            }
        })
    }

    // 异步检索
    async retrieve(query: string, topK: number = 3): Promise<string[]> {
        // 调用embedQuery方法嵌入查询
        const queryEmbedding = await this.embedQuery(query);
        // 在向量存储中检索最相似的文档
        return this.vectorStore.search(queryEmbedding, topK);
    }
}
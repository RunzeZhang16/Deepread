/** 只读模式：部署给朋友看时打开，禁止任何写操作 */
export const READONLY = process.env.READONLY === '1';

/**
 * 自由追问开关。
 *
 * 关闭时只提供预生成好的问答（article.answers），不调用模型——
 * 对外的定性就从"提供生成式 AI 服务"变成"编辑预先编写的内容"，
 * 生成式 AI 应用登记和算法备案可以推迟到企业主体办下来之后。
 *
 * 默认关闭。要打开必须显式写 ENABLE_LIVE_CHAT=1。
 */
export const LIVE_CHAT = process.env.ENABLE_LIVE_CHAT === '1';

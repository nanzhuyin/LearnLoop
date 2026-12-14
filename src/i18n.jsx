import { createContext, useContext, useEffect, useState } from 'react';

const storageKey = 'learnloop-language';
const Language = createContext({ language: 'en', t: english => english });

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem(storageKey) === 'zh' ? 'zh' : 'en');
  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-Hans' : 'en';
    localStorage.setItem(storageKey, language);
  }, [language]);
  return <Language.Provider value={{ language, setLanguage, t: (english, chinese) => language === 'zh' ? chinese : english }}>
    {children}
  </Language.Provider>;
}

export function useLanguage() {
  return useContext(Language);
}

const errors = {
  'Start Ollama and load the local tutor model.': '请启动 Ollama 并加载本地导师模型。',
  'The selected model could not produce a complete answer. Try again or select a different model.': '当前模型未能生成完整回答。请重试或切换模型。',
  'Ollama could not generate a reply. Check the local model.': 'Ollama 生成回答失败。请检查本地模型。',
  'This session changed in another tab. Refresh and try again.': '学习会话已在其他标签页更新。请刷新后重试。',
  'This step is already complete or is out of order.': '该步骤已完成，或当前步骤尚未开放。',
  'LearnLoop could not reach the local app.': 'LearnLoop 无法连接本机应用。',
  'LearnLoop could not complete the request.': 'LearnLoop 未能完成请求。',
  'Enter a question or keyword query up to 550 characters.': '请输入 2 至 550 个字符的问题或关键词。',
  'Answer every question before submitting.': '请回答所有问题后再提交。',
  'Select at least one skill from this topic.': '请至少选择一项本主题的技能。',
  'Keep the assigned skills in this plan.': '请保留本轮需要复习的技能。',
  'Select an available source.': '请选择可用的资料来源。',
  'Load a model and select available uploaded material for this lesson.': '请加载模型，并选择可用的上传课件。',
  'Choose an unfinished lesson section.': '请选择尚未完成的讲解章节。',
  'Review every section in the learning plan first.': '请先完成计划中各章节的学习。',
  'Open the local workspace to use the Q&A agent.': '打开本机工作区即可使用问答智能体。',
  'Enter a question for the tutor.': '请输入想问导师的问题。',
  'Enter a valid API base URL.': '请输入有效的 API 地址。',
  'The compatible API base URL must use HTTPS or a loopback address.': '远程 API 地址请使用 HTTPS。本机服务可使用 HTTP。',
  'Supply an API base URL without credentials or a query.': '请输入服务商提供的基础地址，密钥请填入单独的输入框。',
  'Enter the model ID provided by your API service.': '请输入 API 服务商提供的模型 ID。',
  'Enter the API key provided by your service.': '请输入服务商提供的 API 密钥。',
  'Enter a valid API key without spaces.': '请输入有效的 API 密钥，并检查是否有多余空格。',
  'The saved API key could not be opened. Enter the key again in Model settings.': '无法读取之前保存的密钥，请在模型设置中重新输入。',
  'The model API did not respond in time.': '模型 API 响应超时，请稍后重试。',
  'Could not reach the model API at this address.': '无法连接该模型 API，请检查地址和网络。',
  'The model endpoint returned a non-JSON response.': '该地址返回了非 JSON 响应，请检查是否填入正确的 API 地址。',
  'The model API returned an empty answer. Check the model ID and endpoint.': '模型 API 返回空内容，请检查模型名和地址。',
  'The compatible model API has not been configured.': '请先在模型设置中接入 API。',
  'This model trace is unavailable in your workspace.': '当前工作区无法读取这条模型轨迹。',
  'Ollama returned a non-JSON response.': 'Ollama 返回的响应体无法解析为 JSON。',
  'The local question exceeds the prompt budget. Shorten the current request.': '本次问题超过本地提示词预算，请缩短当前问题。',
};

export function errorMessage(error, t) {
  const message = error?.message || String(error);
  const apiError = /^The configured model API returned HTTP (\d+)\.$/.exec(message);
  if (apiError) return t(message, `模型 API 返回 HTTP ${apiError[1]}。请检查地址、模型名和密钥权限。`);
  return t(message, errors[message] ?? message);
}

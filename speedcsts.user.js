// ==UserScript==
// @name         快速听说测试
// @namespace    https://github.com/itsHenry35
// @version      1.0
// @author       Henry
// @description  驰声听说快速进行-跳过或减半等待时间
// @match        *://91tszx.com/*
// @match        *://*.91tszx.com/*
// @grant        none
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/itsHenry35/speedcsts/main/speedcsts.user.js
// @downloadURL  https://raw.githubusercontent.com/itsHenry35/speedcsts/main/speedcsts.user.js
// ==/UserScript==

(function () {
    'use strict';

    const TARGET = "/api/paperProcedures/getProcedureForWeb";
    console.log("🚀 快速听说测试脚本 已加载");

    // 处理所有指令对象
    function processDirective(obj) {
        if (!obj || typeof obj !== "object") return;

        // 只处理有directive属性的对象
        if (obj.directive) {
            const directive = obj.directive.toLowerCase();

            // 处理 Directions
            if (obj.directive === "play" && typeof obj.desc === "string") {

                const d = obj.desc;

                if (
                    d.startsWith("Directions:") ||
                    d.includes("Now you have 100 seconds") ||
                    d.includes("Questions ${loop") ||
                    d.includes("Questions 17 through 20") ||
                    d.includes("will be read twice") ||
                    d.includes("will have seven seconds") ||
                    d.includes("ten short conversations")
                ) {
                    console.log("🗑 移除 Directions:", d);

                    obj.directive = "wait";
                    obj.duration = 0;
                    obj.size = "small";
                    obj.tip = "Directions";

                    delete obj.audio;
                    delete obj.desc;
                    delete obj.depict;
                }
            }

            // 处理wait指令
            if (directive === "wait") {
                const oldDuration = obj.duration;

                // ===== 空 tip 的等待直接清零（主要是 relax）=====
                if (obj.tip === "") {
                    obj.duration = 0;
                    console.log("🧘 空tip等待 -> 0:", obj.duration);
                }

                // 特殊规则优先
                if (obj.tip === "答题准备") {
                    obj.duration = 0;
                    console.log(`  ⏱️ 答题准备: ${oldDuration}ms -> ${obj.duration}ms`);
                }
                else if (obj.tip === "请检查答案") {
                    obj.duration = 10000;
                    console.log(`  ⏱️ 请检查答案: ${oldDuration}ms -> ${obj.duration}ms`);
                }
                else if (typeof obj.duration === "number" && obj.duration > 0) {
                    // 其他所有wait指令duration减半
                    obj.duration = Math.floor(obj.duration / 2);
                    console.log(`  ⏱️ wait减半: ${oldDuration}ms -> ${obj.duration}ms`);
                }
            }
            else if (directive === "waitnotime") {
                const oldDuration = obj.duration;
                obj.duration = 0;
                console.log(`  ⏱️ waitNoTime: ${oldDuration}ms -> ${obj.duration}ms`);
            }
        }

        // 递归处理所有对象属性
        for (const key in obj) {
            if (obj[key] && typeof obj[key] === "object") {
                processDirective(obj[key]);
            }
        }
    }

    // 深度处理响应数据
    function processResponseData(data) {
        if (!data) return data;

        try {
            // 处理数据结构
            if (data.data && data.data.json && Array.isArray(data.data.json)) {
                console.log(`📊 找到 ${data.data.json.length} 个流程块`);

                data.data.json.forEach((block, blockIndex) => {
                    if (block.flow && Array.isArray(block.flow)) {
                        block.flow.forEach((item, itemIndex) => {
                            // 处理当前指令
                            if (item.directive) {
                                processDirective(item);
                            }

                            // 处理嵌套循环
                            if (item.flow && Array.isArray(item.flow)) {
                                item.flow.forEach(nestedItem => {
                                    processDirective(nestedItem);
                                });
                            }
                        });
                    }
                });
                console.log("✅ 数据处理完成");
            }
        } catch (e) {
            console.error("❌ 数据处理错误:", e);
        }

        return data;
    }

    // 拦截 fetch
    const originalFetch = window.fetch;
    window.fetch = function(...args) {
        const url = args[0] || '';
        const urlString = typeof url === 'string' ? url : url.url || '';

        if (urlString.includes(TARGET)) {
            console.log("🌐 拦截 fetch 请求:", urlString);

            return originalFetch.apply(this, args).then(async response => {
                const clone = response.clone();

                try {
                    const json = await clone.json();
                    console.log("📥 原始响应:", json);

                    const modifiedJson = processResponseData(json);

                    const modifiedResponse = new Response(JSON.stringify(modifiedJson), {
                        status: response.status,
                        statusText: response.statusText,
                        headers: response.headers
                    });

                    console.log("✅ fetch 响应已修改");
                    return modifiedResponse;

                } catch (e) {
                    console.error("❌ fetch 处理失败:", e);
                    return response;
                }
            });
        }

        return originalFetch.apply(this, args);
    };

    // 拦截 XMLHttpRequest
    const XHR = XMLHttpRequest.prototype;
    const originalXHROpen = XHR.open;
    const originalXHRSend = XHR.send;

    XHR.open = function(method, url) {
        this._url = url;
        this._method = method;
        return originalXHROpen.apply(this, arguments);
    };

    XHR.send = function(body) {
        if (this._url && this._url.includes(TARGET)) {
            console.log("🌐 拦截 XHR 请求:", this._url);

            const originalOnReadyStateChange = this.onreadystatechange;

            this.onreadystatechange = (...args) => {
                if (this.readyState === 4 && this.status === 200) {
                    try {
                        const responseText = this.responseText;
                        if (responseText) {
                            const json = JSON.parse(responseText);
                            console.log("📥 XHR 原始响应:", json);

                            const modifiedJson = processResponseData(json);
                            const modifiedText = JSON.stringify(modifiedJson);

                            // 修改响应
                            Object.defineProperty(this, 'responseText', {
                                value: modifiedText,
                                configurable: true,
                                writable: true
                            });

                            Object.defineProperty(this, 'response', {
                                value: modifiedText,
                                configurable: true,
                                writable: true
                            });

                            console.log("✅ XHR 响应已修改");
                        }
                    } catch (e) {
                        console.error("❌ XHR 处理失败:", e);
                    }
                }

                if (originalOnReadyStateChange) {
                    originalOnReadyStateChange.apply(this, args);
                }
            };
        }

        return originalXHRSend.apply(this, arguments);
    };

    console.log("✅ 脚本初始化完成");
})();
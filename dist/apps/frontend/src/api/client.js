"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.api = void 0;
const axios_1 = __importDefault(require("axios"));
exports.api = axios_1.default.create({
    baseURL: '/api',
});
exports.api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    const projectId = localStorage.getItem('projectId');
    if (projectId) {
        config.headers['x-project-id'] = projectId;
    }
    return config;
});
exports.api.interceptors.response.use((response) => response, (error) => {
    if (error.response?.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('projectId');
        window.location.href = '/login';
        return Promise.reject(error);
    }
    const serverMsg = error.response?.data?.error;
    const code = error.response?.data?.code;
    const enriched = new Error(serverMsg || error.message);
    enriched.code = code;
    enriched.statusCode = error.response?.status;
    return Promise.reject(enriched);
});

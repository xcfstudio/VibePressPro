import axios from 'axios'
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

/** 独立的裸 axios 实例，用于刷新令牌，避免拦截器递归 */
const rawHttp = axios.create({ baseURL: BASE_URL, timeout: 15000 })

export default rawHttp

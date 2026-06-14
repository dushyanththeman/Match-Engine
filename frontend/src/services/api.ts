import axios from 'axios';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const documentAPI = {
  upload: async (file: File, documentType: 'po' | 'grn' | 'invoice') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentType', documentType);

    const response = await api.post('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get(`/documents/${id}`);
    return response.data;
  },

  list: async (params?: { type?: string; poNumber?: string }) => {
    const response = await api.get('/documents', { params });
    return response.data;
  },

  delete: async (id: string) => {
    const response = await api.delete(`/documents/${id}`);
    return response.data;
  },
};

export const matchAPI = {
  getByPoNumber: async (poNumber: string) => {
    const response = await api.get(`/match/${poNumber}`);
    return response.data;
  },

  list: async (page: number = 1, limit: number = 20) => {
    const response = await api.get('/match', { params: { page, limit } });
    return response.data;
  },
};

export const healthAPI = {
  check: async () => {
    const response = await api.get('/health');
    return response.data;
  },
};

export default api;

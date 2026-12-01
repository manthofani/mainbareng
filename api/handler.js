import {api} from '../api.mjs';
import {cloudStorage} from '../cloud-storage.mjs';
export default {
  async fetch(request) {
    try {
      const url = new URL(request.url);
      const route = url.searchParams.get('__route');
      if (route !== null) {
        url.pathname = '/api/' + route;
        url.searchParams.delete('__route');
        request = new Request(url, request);
      }
      const {DB,BUCKET}=cloudStorage();
      return await api(request,DB,BUCKET);
    } catch(error) {
      console.error('API initialization failed:',error.message);
      return Response.json({error:'Layanan sementara tidak tersedia.'},{status:503,headers:{'Cache-Control':'no-store'}});
    }
  }
};

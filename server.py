"""本地同源服务：静态文件 + 百度云 API 转发（绕开浏览器跨域限制）。

运行：python server.py
打开：http://127.0.0.1:8766/index.html
"""
import json
import urllib.parse
import urllib.request
import urllib.error
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

PORT = 8766
BAIDU = 'https://aip.baidubce.com'

# 允许转发的百度云接口白名单，避免被当作开放代理滥用
VISION_URL = 'https://aip.baidubce.com/rest/2.0/image-classify/v2/advanced_general'
LLM_URL = 'https://qianfan.baidubce.com/v2/chat/completions'
LLM_MODEL = 'ernie-5.5-flash-preview'
TARGETS = {'/api/baidu/vision', '/api/baidu/llm'}


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def do_OPTIONS(self):
        path = urllib.parse.urlparse(self.path).path
        if path not in TARGETS:
            self.send_error(404)
            return
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        if path not in TARGETS:
            self.send_error(404)
            return
        try:
            length = int(self.headers.get('Content-Length', 0))
            payload = json.loads(self.rfile.read(length) or b'{}')
            if path == '/api/baidu/vision':
                token = str(payload.get('token', '')).strip()
                if not token:
                    raise ValueError('缺少 access_token')
                url = VISION_URL + '?access_token=' + urllib.parse.quote(token)
                body = urllib.parse.urlencode({
                    'image': payload.get('image', ''), 'top_num': 3
                }).encode()
                headers = {'Content-Type': 'application/x-www-form-urlencoded'}
            else:
                key = str(payload.get('apiKey', '')).strip()
                if not key:
                    raise ValueError('缺少千帆 API Key')
                url = LLM_URL
                body = json.dumps({
                    'model': LLM_MODEL,
                    'messages': [{'role': 'user', 'content': payload.get('prompt', '')}]
                }, ensure_ascii=False).encode('utf-8')
                headers = {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key}
            req = urllib.request.Request(url, data=body, headers=headers, method='POST')
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    raw = resp.read()
            except urllib.error.HTTPError as e:
                raw = e.read()
            # 千帆 v2 返回 OpenAI 格式，统一成 {result: 文本} 供页面解析
            if path == '/api/baidu/llm':
                data = json.loads(raw.decode('utf-8'))
                if data.get('choices'):
                    raw = json.dumps({'result': data['choices'][0]['message']['content']},
                                     ensure_ascii=False).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self._cors()
            self.end_headers()
            self.wfile.write(raw)
        except Exception as e:
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self._cors()
            self.end_headers()
            self.wfile.write(json.dumps({'error_msg': str(e)}).encode())


if __name__ == '__main__':
    print(f'服务已启动：http://127.0.0.1:{PORT}/index.html')
    ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()

#!/usr/bin/env python3
"""A stub model server for evidence collection.

Speaks both the OpenAI-compatible API (POST /v1/chat/completions, GET /v1/models) that the CWL
runner uses and the Ollama API (POST /api/chat, GET /api/tags) that the hosts use for a bare
model name. Every reply is the fixed text "STUB REPLY" followed by the length of the prompt it
received, so that a run's control structure can be checked independently of any model, and every
request is appended to the log file given as the second argument (what the model was asked).

    python3 stub-llm.py <port> <request-log.jsonl>
"""
import json, sys, http.server, time

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 18777
LOG = sys.argv[2] if len(sys.argv) > 2 else None

class Handler(http.server.BaseHTTPRequestHandler):
    def _send(self, obj):
        body = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header('content-type', 'application/json')
        self.send_header('content-length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith('/api/tags'):
            self._send({"models": [{"name": "stub", "size": 1, "details": {"parameter_size": "0B", "quantization_level": "none"}}]})
        elif self.path.startswith('/v1/models'):
            self._send({"data": [{"id": "stub", "owned_by": "evidence"}]})
        else:
            self._send({})

    def do_POST(self):
        n = int(self.headers.get('content-length', 0))
        body = json.loads(self.rfile.read(n) or b'{}')
        messages = body.get('messages', [])
        prompt_chars = sum(len(m.get('content', '')) for m in messages)
        reply = "STUB REPLY (%d prompt chars)" % prompt_chars
        if LOG:
            with open(LOG, 'a', encoding='utf-8') as fh:
                fh.write(json.dumps({"t": time.time(), "path": self.path, "model": body.get('model'),
                                     "messages": messages, "json_mode": bool(body.get('format') == 'json' or body.get('response_format'))}) + "\n")
        if self.path.startswith('/api/chat'):
            self._send({"model": body.get('model'), "message": {"role": "assistant", "content": reply}, "done": True})
        else:
            self._send({"id": "stub", "object": "chat.completion", "choices": [{"index": 0, "message": {"role": "assistant", "content": reply}, "finish_reason": "stop"}]})

    def log_message(self, *args):
        pass

http.server.HTTPServer(('127.0.0.1', PORT), Handler).serve_forever()

"""Portfolio server. Run python server.py; see README for inference and email settings."""
import json
import os
import re
import smtplib
import sqlite3
import ssl
import threading
import time
from email.message import EmailMessage
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from uuid import uuid4

ROOT = Path(__file__).resolve().parent
lock = threading.Lock()
detector = None
last_send = {}
def infer(raw, mime):
    endpoint = os.getenv("BRAINSCAN_API_URL", "").rstrip("/")
    if endpoint:
        boundary = uuid4().hex
        header = f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="scan"\r\nContent-Type: {mime}\r\n\r\n'
        payload = header.encode() + raw + f"\r\n--{boundary}--\r\n".encode()
        def predict(task):
            req = Request(f"{endpoint}/predict/{task}", data=payload, headers={"Content-Type":f"multipart/form-data; boundary={boundary}"})
            with urlopen(req, timeout=120) as res:
                return json.load(res)
        cls, det = predict("classify"), predict("detect")
        return {"probabilities":cls["probabilities"],"annotated":det["annotated_image"],"count":len(det["detections"])}
    from PIL import Image
    from ultralytics import YOLO
    global detector
    with Image.open(BytesIO(raw)) as image:
        if image.format not in ("PNG","JPEG") or image.width*image.height>16000000:
            raise ValueError("Invalid image")
        with lock:
            if detector is None:
                detector = YOLO(str(ROOT/"models/brainscan-yolo.pt"))
            result = detector.predict(image.convert("RGB"),conf=.25,verbose=False)[0]
            boxes = [{"xy":box.xyxyn[0].tolist(),"label":result.names[int(box.cls[0])]} for box in result.boxes]
    return {"boxes":boxes,"probabilities":None,"count":len(boxes)}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):
        super().__init__(*args,directory=str(ROOT/"public"),**kw)
    def reply(self,status,obj):
        body=json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type","application/json")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path == "/api/status":
            return self.reply(200,{"classifier":bool(os.getenv("BRAINSCAN_API_URL"))})
        super().do_GET()
    def do_POST(self):
        path=urlsplit(self.path).path
        if path not in ("/api/contact","/api/scan"):
            return self.reply(404,{})
        origin=self.headers.get("Origin")
        if origin and urlsplit(origin).netloc!=self.headers.get("Host"):
            return self.reply(403,{})
        try:
            size=int(self.headers.get("Content-Length",0))
            if not 0<size<=(8*1024*1024 if path=="/api/scan" else 16000):
                return self.reply(413,{})
            raw=self.rfile.read(size)
            if path=="/api/scan":
                mime=self.headers.get_content_type()
                if mime not in ("image/jpeg","image/png"): return self.reply(415,{})
                return self.reply(200,infer(raw,mime))
            data=json.loads(raw)
            sender=data["email"].strip()
            if not re.fullmatch(r"[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+",sender) or not data["message"].strip() or len(data["message"])>4000:
                return self.reply(400,{})
            if not isinstance(data.get("name"), str) or not 0 < len(data["name"].strip()) <= 100:
                return self.reply(400,{})
            with lock:
                now=time.monotonic()
                for key in list(last_send):
                    if now-last_send[key]>60: del last_send[key]
                ip=self.client_address[0]
                if ip in last_send: return self.reply(429,{})
                last_send[ip]=now
            if not os.getenv("SMTP_HOST"):
                directory = Path(os.getenv("CONTACT_DATA_DIR", ROOT / "private"))
                directory.mkdir(mode=0o700, parents=True, exist_ok=True)
                with sqlite3.connect(directory / "inbox.sqlite3") as db:
                    db.execute("CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, received TEXT DEFAULT CURRENT_TIMESTAMP, name TEXT, email TEXT, message TEXT)")
                    db.execute("INSERT INTO messages(name,email,message) VALUES(?,?,?)", (data["name"],sender,data["message"]))
                return self.reply(200,{"sent":True})
            msg=EmailMessage()
            msg["From"]=os.environ["MAIL_FROM"]
            msg["To"]="abdoelhadere3@gmail.com"
            msg["Reply-To"]=sender
            msg["Subject"]="Portfolio contact"
            msg.set_content(data["name"]+"\n\n"+data["message"])
            with smtplib.SMTP(os.environ["SMTP_HOST"],int(os.getenv("SMTP_PORT","587")),timeout=12) as mail:
                mail.starttls(context=ssl.create_default_context())
                if os.getenv("SMTP_USER"):mail.login(os.environ["SMTP_USER"],os.environ["SMTP_PASSWORD"])
                mail.send_message(msg)
            return self.reply(200,{"sent":True})
        except (ValueError,KeyError,TypeError):return self.reply(400,{})
        except Exception:return self.reply(503,{"error":"unavailable"})
if __name__=="__main__":
    ThreadingHTTPServer((os.getenv("HOST","127.0.0.1"),int(os.getenv("PORT","8765"))),Handler).serve_forever()

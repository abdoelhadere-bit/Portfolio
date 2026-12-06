"""Read messages delivered to the private local inbox."""
import os
from pathlib import Path
import sqlite3
directory = Path(os.getenv("CONTACT_DATA_DIR", Path(__file__).resolve().parents[1] / "private"))
path = directory / "inbox.sqlite3"
if not path.exists():
    print("No messages yet.")
else:
    with sqlite3.connect(f"{path.as_uri()}?mode=ro",uri=True) as db:
        for received,name,email,message in db.execute("SELECT received,name,email,message FROM messages ORDER BY id DESC"):
            print(f"{received}   {name} <{email}>\n{message}\n")

import json
import os
import httpx
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"backend"))
import memory
from brain import Supervisor


class Durable(unittest.TestCase):
    def test_reopen_and_forget(self):
        with tempfile.TemporaryDirectory() as d, patch.object(memory,"ROOT",Path(d)):
            db=memory.connect()
            def op(name,**data):
                with db:
                    return memory.operate(db,dict(op=name,**data))
            op("profile",profile={"name":"Tester"})
            op("remember",text="Automobiles and trucks are my hobby")
            op("remember",text="Pasta and Italian recipes")
            for kind in ["user","assistant"]:
                op("event",thread="first",turn="uuid",model="model",text=kind,kind=kind)
            db.close()
            db=memory.connect()
            self.assertEqual(op("view")["profile"]["name"],"Tester")
            self.assertEqual(len(op("view")["history"]),2)
            result=op("context",thread="first",text="cars and vehicles")
            self.assertEqual(result["recent"],[["user","assistant"]])
            self.assertEqual(op("context",thread="second",text="cars")["recent"],[])
            if memory.MODEL.exists():
                self.assertIn("Model2Vec",result["method"])
                self.assertIn("Automobiles",result["facts"][0])
            with self.assertRaises(Exception):
                db.execute("DELETE FROM audit")
            for fact in op("view")["facts"]:
                op("forget",id=fact["id"])
            self.assertEqual(op("view")["facts"],[])
            self.assertEqual(len(op("view")["history"]),2)
            db.close()


class Graph(unittest.IsolatedAsyncioTestCase):
    async def test_transports(self):
        real = httpx.AsyncClient
        calls = []
        def handle(request):
            calls.append(request.url.host)
            payload=json.loads(request.content)
            if request.url.port == 1234:
                self.assertEqual(request.url.path,"/v1/chat/completions")
                self.assertEqual(payload["model"],"google/gemma-4-e2b")
                answer="Studio answer"
                if "response_format" in payload:
                    self.assertEqual(payload["response_format"]["type"],"json_schema")
                    answer='{"steps":[]}'
                return httpx.Response(200,json={"choices":[{"message":{"content":answer}}],"usage":{"completion_tokens":2}})
            if request.url.host=="127.0.0.1":
                self.assertEqual(payload["model"],"gemma4:e2b")
                return httpx.Response(200,json={"message":{"content":"Local answer"},"eval_count":4})
            self.assertEqual(request.url.host,"generativelanguage.googleapis.com")
            self.assertEqual(request.headers["x-goog-api-key"],"test")
            return httpx.Response(200,json={"candidates":[{"content":{"parts":[{"text":"Cloud answer"}]}}],"usageMetadata":{"promptTokenCount":8}})
        def factory(**kwargs):
            return real(transport=httpx.MockTransport(handle),**kwargs)
        with patch.dict(os.environ,GEMINI_MODEL="test",GEMINI_API_KEY="test"),patch("brain.httpx.AsyncClient",factory):
            req=dict(allowed=[],context={},thread="a",question="Hello",brain="gemma4:e2b")
            self.assertEqual((await Supervisor(req).run())["usage"]["output"],4)
            req["brain"]="gemini"
            with self.assertRaises(ValueError):
                await Supervisor(req).run()
            req["consent"]=True
            self.assertEqual((await Supervisor(req).run())["usage"]["input"],8)
            self.assertEqual(calls,["127.0.0.1","generativelanguage.googleapis.com"])
            req.update(brain="lmstudio:google/gemma-4-e2b",allowed=["SQLite"],consent=False)
            result=await Supervisor(req).run()
            self.assertEqual(result["answer"],"Studio answer")
            self.assertEqual(result["usage"]["output"],4)

    async def test_tools(self):
        app=Supervisor(dict(allowed=["SQLite"],thread="thread",context={},question="travel",brain="gemma4:e2b"))
        async def generate(instruction,data,structured=False):
            if structured:return json.dumps({"steps":[{"source":"SQLite","query":"travel"}]})
            self.assertEqual(data["sources"][0]["records"]["items"],["trip"])
            return "Trip"
        app.generate=generate
        import io
        with patch("sys.stdin",io.StringIO('{"items":["trip"]}\n')), patch("sys.stdout",io.StringIO()):
            output=await app.run()
        self.assertEqual(output["answer"],"Trip")
        app.request["allowed"]=["Drive"]
        with self.assertRaises(ValueError):
            await app.run()


if __name__=="__main__":
    unittest.main()

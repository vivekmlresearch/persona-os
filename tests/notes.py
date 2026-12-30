from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
import notes


class StorageTests(unittest.TestCase):
    def test_cloud_first(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            notes.local(root, ("Private", "Local only"))
            with patch.object(notes, "cloud") as remote:
                for rows in ([], [["Public", "Remote only"]]):
                    remote.return_value = ("Connected", rows)
                    with patch.object(notes, "local", side_effect=AssertionError):
                        result = notes.lookup("auto", "project", root)
                        self.assertEqual(result["rows"], rows)
                        self.assertEqual(result["source"], "Firestore")
                remote.return_value = ("Unavailable", [])
                result = notes.lookup("auto", "project", root)
                self.assertEqual(result["rows"], [("Private", "Local only")])
                self.assertEqual(result["source"], "SQLite")
                self.assertEqual(remote.call_count, 3)


if __name__ == "__main__":
    unittest.main()

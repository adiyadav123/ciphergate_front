import os
import sys
import unittest
from pathlib import Path

os.environ.setdefault("SUPABASE_URL", "http://localhost:54321")
os.environ.setdefault("SUPABASE_ANON_KEY", "test-key")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import ChatSendReq, ChatTypingReq


class GuestChatRequestTests(unittest.TestCase):
    def test_guest_message_does_not_require_user_id(self):
        request = ChatSendReq(session_id="guest-session", content="Hello")

        self.assertIsNone(request.user_id)

    def test_guest_typing_does_not_require_user_id(self):
        request = ChatTypingReq(session_id="guest-session", is_typing=True)

        self.assertIsNone(request.user_id)

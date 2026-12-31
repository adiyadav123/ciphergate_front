# Persistent Chat Implementation - Setup Guide

## Overview
Chat rooms are now persistent and will be saved to your Supabase database. When the creator deletes a room, it vanishes from everyone's history.

## What Changed

### Backend (main.py)
1. **Added chat database models** - Chat models now include `user_id` to track who created/joined
2. **Updated endpoints** to save to Supabase:
   - `POST /chat/rooms` - Saves room with creator_user_id
   - `POST /chat/rooms/{room_id}/join` - Saves participant info
   - `POST /chat/rooms/{room_id}/messages` - Persists all messages
   - `DELETE /chat/rooms/{room_id}` - Deletes room for all participants
3. **New endpoint** `GET /chat/rooms/user/{user_id}` - Retrieves user's chat history

### Frontend (chat/page.jsx)
1. **Chat History View** - Shows all rooms created or joined by user
2. **Persistent State** - Can rejoin previous chat rooms
3. **Creator Indicator** - Shows which rooms you created
4. **Auto-refresh** - Chat history updates after creating/deleting rooms

## Database Setup

You need to create 3 new tables in your Supabase database:

**Option 1: Use the SQL Script (Recommended)**
1. Go to your Supabase dashboard
2. Open the SQL Editor
3. Copy the contents of `setup_chat_tables.sql` (at the root of your project)
4. Paste it into the SQL editor and run

**Option 2: Manual Creation**
If the script has issues, run these individual commands in Supabase SQL Editor:

```sql
CREATE TABLE IF NOT EXISTS chat_rooms (
  id TEXT PRIMARY KEY,
  creator_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  session_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  author TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_chat_rooms_creator ON chat_rooms(creator_user_id);
CREATE INDEX idx_chat_participants_room ON chat_participants(room_id);
CREATE INDEX idx_chat_participants_user ON chat_participants(user_id);
CREATE INDEX idx_chat_messages_room ON chat_messages(room_id);
CREATE INDEX idx_chat_messages_created ON chat_messages(created_at DESC);
```

## How It Works

1. **Creating a Room**
   - Saves to `chat_rooms` with your user_id as creator
   - You're automatically a participant

2. **Joining a Room**
   - Adds you to `chat_participants`
   - You can see all messages sent after you joined

3. **Sending Messages**
   - Persisted in `chat_messages` table
   - Visible to all participants

4. **Deleting a Room**
   - Only the creator can delete
   - Removes room and ALL messages from everyone's history
   - Updates immediately in both database and UI

5. **Chat History**
   - Shows all rooms you created or joined
   - Shows message count and "creator" badge for your rooms
   - Click any room to rejoin and view messages

## Testing

After setting up the database tables:

1. Create a new chat room
2. Go to dashboard and come back to chat - your room should appear in history
3. Invite someone using the share link
4. They should be able to join and see the room was created by you
5. Delete the room - it should vanish from both your histories

## Notes

- Messages are still stored permanently (won't vanish on reload)
- Chat anonymity is preserved (random display names)
- Real-time polling (~2s) keeps in-memory cache in sync
- One user can have multiple chat sessions active simultaneously

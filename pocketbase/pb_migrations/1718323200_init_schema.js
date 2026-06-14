/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  // helper: id of an already-saved collection
  const cid = (name) => app.findCollectionByNameOrId(name).id;

  // 1. users (auth) — PocketBase 0.23+ auto-creates a "users" auth collection;
  //    update it with our fields and rules instead of creating a duplicate.
  const users = app.findCollectionByNameOrId("users");
  users.listRule = "";
  users.viewRule = "";
  users.createRule = "";
  users.updateRule = "id = @request.auth.id";
  users.deleteRule = "id = @request.auth.id";
  users.fields.add(new Field({ type: "text", name: "username", required: true, max: 50 }));
  users.fields.add(new Field({ type: "text", name: "name", required: false, max: 100 }));
  users.fields.add(new Field({ type: "text", name: "bio", required: false, max: 500 }));
  users.fields.add(new Field({ type: "file", name: "avatar", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] }));
  users.fields.add(new Field({ type: "file", name: "cover", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] }));
  users.addIndex("idx_users_username", true, "username", "");
  app.save(users);

  // 2. groups
  const groups = new Collection({
    type: "base",
    name: "groups",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "name", type: "text", required: true, max: 100 },
      { name: "description", type: "text", required: false, max: 1000 },
      { name: "cover", type: "file", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp"] },
      { name: "owner", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(groups);
  const groups2 = app.findCollectionByNameOrId("groups");
  groups2.createRule = "@request.auth.id != '' && @request.body.owner = @request.auth.id";
  groups2.updateRule = "owner = @request.auth.id";
  groups2.deleteRule = "owner = @request.auth.id";
  app.save(groups2);

  // 3. posts
  const posts = new Collection({
    type: "base",
    name: "posts",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "author", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "content", type: "text", required: false, max: 5000 },
      { name: "image", type: "file", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] },
      { name: "group", type: "relation", required: false, maxSelect: 1, collectionId: cid("groups"), cascadeDelete: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(posts);
  const posts2 = app.findCollectionByNameOrId("posts");
  posts2.createRule = "@request.auth.id != '' && @request.body.author = @request.auth.id";
  posts2.updateRule = "author = @request.auth.id";
  posts2.deleteRule = "author = @request.auth.id";
  app.save(posts2);

  // 4. comments
  const comments = new Collection({
    type: "base",
    name: "comments",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "post", type: "relation", required: true, maxSelect: 1, collectionId: cid("posts"), cascadeDelete: true },
      { name: "author", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "content", type: "text", required: true, max: 2000 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(comments);
  const comments2 = app.findCollectionByNameOrId("comments");
  comments2.createRule = "@request.auth.id != '' && @request.body.author = @request.auth.id";
  comments2.updateRule = "author = @request.auth.id";
  comments2.deleteRule = "author = @request.auth.id";
  app.save(comments2);

  // 5. likes
  const likes = new Collection({
    type: "base",
    name: "likes",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "post", type: "relation", required: true, maxSelect: 1, collectionId: cid("posts"), cascadeDelete: true },
      { name: "user", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(likes);
  const likes2 = app.findCollectionByNameOrId("likes");
  likes2.createRule = "@request.auth.id != '' && @request.body.user = @request.auth.id";
  likes2.updateRule = null;
  likes2.deleteRule = "user = @request.auth.id";
  likes2.addIndex("idx_likes_post_user", true, "post, user", "");
  app.save(likes2);

  // 6. friendships
  const friendships = new Collection({
    type: "base",
    name: "friendships",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "requester", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "recipient", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["pending", "accepted"] },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(friendships);
  const friendships2 = app.findCollectionByNameOrId("friendships");
  friendships2.listRule = "requester = @request.auth.id || recipient = @request.auth.id";
  friendships2.viewRule = "requester = @request.auth.id || recipient = @request.auth.id";
  friendships2.createRule = "requester = @request.auth.id";
  friendships2.updateRule = "recipient = @request.auth.id";
  friendships2.deleteRule = "requester = @request.auth.id || recipient = @request.auth.id";
  friendships2.addIndex("idx_friendships_pair", true, "requester, recipient", "");
  app.save(friendships2);

  // 7. conversations
  const conversations = new Collection({
    type: "base",
    name: "conversations",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "participants", type: "relation", required: true, maxSelect: 2, collectionId: cid("users"), cascadeDelete: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(conversations);
  const conversations2 = app.findCollectionByNameOrId("conversations");
  conversations2.listRule = "@request.auth.id ?= participants.id";
  conversations2.viewRule = "@request.auth.id ?= participants.id";
  conversations2.createRule = "@request.auth.id != '' && @request.auth.id ?= @request.body.participants.id";
  conversations2.updateRule = "@request.auth.id ?= participants.id";
  conversations2.deleteRule = null;
  app.save(conversations2);

  // 8. messages
  const messages = new Collection({
    type: "base",
    name: "messages",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "conversation", type: "relation", required: true, maxSelect: 1, collectionId: cid("conversations"), cascadeDelete: true },
      { name: "sender", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "content", type: "text", required: true, max: 5000 },
      { name: "read", type: "bool" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(messages);
  const messages2 = app.findCollectionByNameOrId("messages");
  messages2.listRule = "@request.auth.id ?= conversation.participants.id";
  messages2.viewRule = "@request.auth.id ?= conversation.participants.id";
  messages2.createRule = "sender = @request.auth.id && @request.auth.id ?= conversation.participants.id";
  messages2.updateRule = "@request.auth.id ?= conversation.participants.id";
  messages2.deleteRule = "sender = @request.auth.id";
  app.save(messages2);

  // 9. notifications
  const notifications = new Collection({
    type: "base",
    name: "notifications",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "user", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "actor", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "type", type: "select", required: true, maxSelect: 1, values: ["like", "comment", "friend_request", "friend_accept", "message"] },
      { name: "post", type: "relation", required: false, maxSelect: 1, collectionId: cid("posts"), cascadeDelete: true },
      { name: "read", type: "bool" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(notifications);
  const notifications2 = app.findCollectionByNameOrId("notifications");
  notifications2.listRule = "user = @request.auth.id";
  notifications2.viewRule = "user = @request.auth.id";
  notifications2.createRule = "@request.auth.id != ''";
  notifications2.updateRule = "user = @request.auth.id";
  notifications2.deleteRule = "user = @request.auth.id";
  app.save(notifications2);

  // 10. group_members
  const groupMembers = new Collection({
    type: "base",
    name: "group_members",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      { name: "group", type: "relation", required: true, maxSelect: 1, collectionId: cid("groups"), cascadeDelete: true },
      { name: "user", type: "relation", required: true, maxSelect: 1, collectionId: cid("users"), cascadeDelete: true },
      { name: "role", type: "select", required: true, maxSelect: 1, values: ["admin", "member"] },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(groupMembers);
  const groupMembers2 = app.findCollectionByNameOrId("group_members");
  groupMembers2.listRule = "@request.auth.id != ''";
  groupMembers2.viewRule = "@request.auth.id != ''";
  groupMembers2.createRule = "@request.auth.id != ''";
  groupMembers2.updateRule = "user = @request.auth.id";
  groupMembers2.deleteRule = "user = @request.auth.id";
  groupMembers2.addIndex("idx_group_members_pair", true, "group, user", "");
  app.save(groupMembers2);
}, (app) => {
  // revert: delete in reverse dependency order (users is not deleted — it's auto-created by PocketBase)
  const names = ["group_members", "notifications", "messages", "conversations", "friendships", "likes", "comments", "posts", "groups"];
  for (const n of names) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
});

# PocketBase backend

Download the PocketBase binary (v0.23 or newer) into this directory.

```bash
# Linux x64 example — check https://github.com/pocketbase/pocketbase/releases for the latest
cd pocketbase
curl -L -o pb.zip https://github.com/pocketbase/pocketbase/releases/download/v0.23.0/pocketbase_0.23.0_linux_amd64.zip
unzip pb.zip pocketbase && rm pb.zip
chmod +x pocketbase
```

Run it (applies migrations in `pb_migrations/` automatically):

```bash
./pocketbase serve
```

Admin UI: http://127.0.0.1:8090/_/  — create the first superuser when prompted.
API base: http://127.0.0.1:8090

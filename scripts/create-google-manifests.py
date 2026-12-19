#!/usr/bin/env python3
"""Generate the six Google service manifests after setting GOOGLE_SERVICES_CLIENT_ID."""
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLIENT_ID = os.environ.get("GOOGLE_SERVICES_CLIENT_ID", "")
if not re.fullmatch(r"[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com", CLIENT_ID):
    raise SystemExit("Set GOOGLE_SERVICES_CLIENT_ID to the new Google OAuth Web client ID")

SERVICES = {
    "search-console": ("Search Console", "搜索与站点分析", "管理 Search Console 站点、搜索表现和站点地图。", "View search performance, URL indexing, and sitemaps.", "https://www.googleapis.com/auth/webmasters", ["www.googleapis.com", "searchconsole.googleapis.com"], [
        ("list_sites", "列出站点", "List sites", ""), ("search_analytics", "查询搜索表现", "Search analytics", "site_url request_json"),
        ("inspect_url", "检查网址收录", "Inspect URL", "site_url inspection_url"),
        ("list_sitemaps", "列出站点地图", "List sitemaps", "site_url"),
        ("submit_sitemap", "提交站点地图", "Submit sitemap", "site_url sitemap_url"),
        ("delete_sitemap", "移除站点地图", "Remove sitemap", "site_url sitemap_url")]),
    "google-drive": ("Google Drive", "Google 云端硬盘", "查看和整理 Cuebo 创建或已授权的云端硬盘文件，写入前确认。", "Find and organize Drive files created by or individually authorized to Cuebo.", "https://www.googleapis.com/auth/drive.file", ["www.googleapis.com"], [
        ("list_files", "搜索已授权文件", "Find authorized files", ""), ("get_file", "查看文件", "Get file", "file_id"),
        ("create_folder", "创建文件夹", "Create folder", "name"), ("update_file", "修改文件信息", "Update file metadata", "file_id"),
        ("move_file", "移动文件", "Move file", "file_id target_folder_id current_folder_id"), ("copy_file", "复制文件", "Copy file", "file_id"),
        ("set_trash", "管理回收站", "Move or restore file", "file_id trashed"), ("list_permissions", "查看共享权限", "List permissions", "file_id")]),
    "google-docs": ("Google Docs", "Google 文档", "读取和编辑 Google 文档，写入前确认。", "Read and edit Google Docs with approval for changes.", "https://www.googleapis.com/auth/documents", ["docs.googleapis.com"], [
        ("read_document", "阅读文档", "Read document", "document_id"), ("create_document", "新建文档", "Create document", "title"),
        ("append_text", "追加正文", "Append text", "document_id text"), ("replace_text", "替换文字", "Replace text", "document_id find replace"),
        ("batch_update", "编辑文档", "Edit document", "document_id request_json")]),
    "google-sheets": ("Google Sheets", "Google 表格", "读取和编辑表格单元格与结构，写入前确认。", "Read and edit Sheets values and structure with approval.", "https://www.googleapis.com/auth/spreadsheets", ["sheets.googleapis.com"], [
        ("get_spreadsheet", "查看表格结构", "Get spreadsheet", "spreadsheet_id"), ("read_values", "读取单元格", "Read cells", "spreadsheet_id range"),
        ("create_spreadsheet", "新建表格", "Create spreadsheet", "title"), ("update_values", "修改单元格", "Update cells", "spreadsheet_id range values_json"),
        ("append_values", "追加表格行", "Append rows", "spreadsheet_id range values_json"), ("clear_values", "清空单元格", "Clear cells", "spreadsheet_id range"),
        ("batch_update", "修改表格结构", "Edit spreadsheet", "spreadsheet_id request_json")]),
    "google-tasks": ("Google Tasks", "Google 任务", "查看和管理任务清单及任务，写入前确认。", "Read and manage task lists and tasks with approval.", "https://www.googleapis.com/auth/tasks", ["tasks.googleapis.com"], [
        ("list_tasklists", "列出任务清单", "List task lists", ""), ("list_tasks", "列出任务", "List tasks", "tasklist_id"),
        ("get_task", "查看任务", "Get task", "tasklist_id task_id"), ("create_task", "新建任务", "Create task", "tasklist_id title"),
        ("update_task", "修改任务", "Update task", "tasklist_id task_id body_json"), ("move_task", "移动任务", "Move task", "tasklist_id task_id"),
        ("delete_task", "删除任务", "Delete task", "tasklist_id task_id")]),
    "google-calendar": ("Google Calendar", "Google 日历", "查看日程和忙闲状态，确认后创建或修改日程。", "Read calendars and events; change events with approval.", "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.freebusy", ["www.googleapis.com"], [
        ("list_calendars", "列出日历", "List calendars", ""), ("list_events", "查找日程", "Find events", ""),
        ("get_event", "查看日程", "Get event", "event_id"), ("freebusy", "查询忙闲", "Find free time", "start end"),
        ("create_event", "新建日程", "Create event", "event_json"), ("update_event", "修改日程", "Update event", "event_id event_json"),
        ("delete_event", "删除日程", "Delete event", "event_id")]),
}

WRITES = {
    "search-console": {"submit_sitemap", "delete_sitemap"},
    "google-drive": {"create_folder", "update_file", "move_file", "copy_file", "set_trash"},
    "google-docs": {"create_document", "append_text", "replace_text", "batch_update"},
    "google-sheets": {"create_spreadsheet", "update_values", "append_values", "clear_values", "batch_update"},
    "google-tasks": {"create_task", "update_task", "move_task", "delete_task"},
    "google-calendar": {"create_event", "update_event", "delete_event"},
}

for service_id, (english, chinese, description, en_description, scope, hosts, tool_specs) in SERVICES.items():
    tools = []
    source = (ROOT / service_id / "main.js").read_text(encoding="utf-8")
    for name, zh_name, en_name, required in tool_specs:
        definition = {"name": name, "displayName": {"zh-Hans": zh_name, "en": en_name}, "description": zh_name + "。"}
        if name in WRITES[service_id]:
            definition["requiresApproval"] = True
        section_match = re.search(r'registerTool\("' + re.escape(name) + r'",\s*g\.tool\(function\s*\([^)]*\)\s*\{(.*?)\n\}\)\);', source, re.S)
        if not section_match:
            raise ValueError(f"Missing tool implementation: {service_id}/{name}")
        used = set(re.findall(r"\ba\.([a-z][a-z0-9_]*)", section_match.group(1)))
        required_names = set(required.split()) if required else set()
        if not required_names.issubset(used):
            raise ValueError(f"Required parameter mismatch: {service_id}/{name}: {required_names - used}")
        if used:
            parameters = {}
            for key in sorted(used):
                kind = "boolean" if key in {"trashed", "formatted", "raw", "show_completed", "show_hidden", "notify_attendees", "match_case"} else "number" if key == "limit" else "array" if key == "calendar_ids" else "string"
                item = {"type": kind}
                if kind == "array": item["items"] = {"type": "string"}
                if key in required_names: item["required"] = True
                parameters[key] = item
            definition["parameters"] = parameters
        tools.append(definition)
    manifest = {
        "id": service_id, "name": chinese, "description": description,
        "pe": f"仅按用户要求使用 {english}。写入或删除前说明目标和影响，App 会逐次请求批准。遇到权限不足或配额限制要如实说明。",
        "version": "1.0.1", "minAppVersion": "1.1",
        "iconURL": f"https://raw.githubusercontent.com/cuebo/plugins/main/icons/{service_id}.png",
        "files": {"main.js": "main.js", "scripts/google-api.js": "scripts/google-api.js"},
        "networkHosts": hosts,
        "oauth": {
            "provider": service_id, "clientID": CLIENT_ID,
            "authorizationURL": f"https://oauth.myservers.plus/{service_id}/authorize",
            "tokenURL": f"https://oauth.myservers.plus/{service_id}/token",
            "redirectURL": f"https://oauth.myservers.plus/{service_id}",
            "callbackURL": f"cuebo://plugin-auth/{service_id}",
            "scope": scope, "authorizationParameters": {"access_type": "offline", "prompt": "consent"},
            "consentDisclosure": {
                "zh-Hans": f"连接 {chinese} 后，Cuebo 可按你的指令访问该服务的数据；写入操作需要逐次批准。相关工具结果可能发送给你配置的模型服务商。OAuth 中转仅交换和刷新令牌，不保存服务数据；令牌保存在本机钥匙串。你可随时断开连接。",
                "en": f"Connecting {english} lets Cuebo access its data for your requests. Each write requires approval. Relevant results may be sent to your selected model provider. The OAuth relay exchanges and refreshes tokens without storing service data; tokens stay in the iOS Keychain. You can disconnect at any time."
            },
            "privacyURL": "https://oauth.myservers.plus/privacy", "tokenField": "token", "apiHosts": hosts,
        },
        "config": [{"id": "token", "title": f"{chinese} 授权令牌", "type": "secret", "required": True}],
        "tools": tools,
        "localizations": {"en": {"name": english, "description": en_description,
            "pe": f"Use {english} only as requested. Explain the target and impact before writing or deleting; the app asks for approval for each write."}},
    }
    if service_id == "google-drive":
        manifest["version"] = "1.1.0"
        manifest["pe"] = '仅按用户要求操作 Cuebo 创建或用户单独授权的 Drive 文件。搜索仅覆盖这些文件；无法访问其他文件时请如实说明。写入或删除前说明目标和影响，App 会逐次请求批准。'
        manifest["oauth"]["provider"] = "google-drive-file"
        manifest["oauth"]["callbackURL"] = "cuebo://plugin-auth/google-drive-file"
        manifest["oauth"]["consentDisclosure"] = {'zh-Hans': 'Cuebo 仅可访问由此应用创建或用户单独授权的云端硬盘文件，写入操作需逐次批准。相关工具结果可能发送给你选择的模型服务商。OAuth 中转仅交换和刷新令牌，令牌保存在本机钥匙串。若之前连接过云端硬盘，请撤销旧的广泛授权后重新连接。', 'en': 'Cuebo can access only Drive files created by this app or individually authorized by you. Writes require approval. Relevant results may be sent to your selected model provider. The OAuth relay exchanges and refreshes tokens; tokens stay in the iOS Keychain. If previously connected, revoke the old broad access and reconnect.'}
        manifest["tools"][0]["description"] = "搜索由 Cuebo 创建或已单独授权的文件。"
        manifest["localizations"]["en"]["pe"] = 'Access only Drive files created by or individually authorized to Cuebo. Searches cover only those files. Explain access limitations and confirm writes or deletions; the app requests approval.'
    path = ROOT / service_id / "plugin.json"
    path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

english = json.loads((ROOT / "catalog_en.json").read_text(encoding="utf-8"))
for service_id, (en_name, _, _, en_description, *_rest) in SERVICES.items():
    english[service_id] = {"name": en_name, "description": en_description}
(ROOT / "catalog_en.json").write_text(json.dumps(dict(sorted(english.items())), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

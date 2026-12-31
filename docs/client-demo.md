# Show the website and admin portal from your PC

This demo runs on your computer. It starts with the sample catalog from this branch. No Supabase setup, database, staff credentials or mail keys are needed. The demo generates a new password each time it starts.

## Start in Windows PowerShell

Use Git, Node.js 24 with npm and desktop VS Code. Open a separate working copy so your usual project and its settings stay untouched.

```powershell
$demo = Join-Path $env:TEMP ("Isolative-Demo-" + [guid]::NewGuid())
git clone --depth 1 --branch main https://github.com/harsh-jamdar1217/Isolative-Website.git "$demo"
if ($LASTEXITCODE -eq 0) { code "$demo" }
```

If Windows cannot find `code`, open VS Code and use **File → Open Folder**. The command `Write-Output $demo` shows the folder. Open the root containing `frontend` and `.vscode`. Review the workspace trust prompt.

Press **Ctrl+Shift+B** to run **Start Isolative client demo**. This runs a clean install inside `frontend`, builds the demo and starts the server. Keep its terminal open. If the task is unavailable, use these PowerShell commands from the new repository root.

```powershell
Set-Location .\frontend
npm.cmd ci --include=dev
if ($LASTEXITCODE -eq 0) { npm.cmd run demo }
```

Open [the website](http://127.0.0.1:4177/) and [Admin sign-in](http://127.0.0.1:4177/admin) locally first. Look for **Client demo**. The terminal prints the password, and the login page pre-fills `demo@isolative.example`. Use only this temporary login. Staff MFA remains separate. A dashboard session ends after 20 minutes of inactivity or one hour, and a refresh requires sign-in again.

## Share one port

1. In VS Code, open **View → Terminal** and select **Ports**. If hidden, use **Ctrl+Shift+P → Ports: Focus on Ports View** or **View → Open View… → Ports**.
2. Choose **Forward a Port** and enter **4177**. Sign into the account VS Code requests for port forwarding. Forward only the demo. Leave any development or staging ports private.
3. Right-click **4177** and choose **Port Visibility → Public** if you want anyone with the link to view the sample site. A private port requires the tunnel owner's account. If your organization disables public forwarding, use screen sharing.
4. Copy the HTTPS **Forwarded Address**. Test it in a private browser window or on your phone over mobile data. A Microsoft tunnel warning can appear on first visit. Confirm that the address matches the one you copied and that the site shows **Client demo**.
5. Send the client the HTTPS address. They can click **Admin sign-in** or add `/admin` to the address. Send the temporary password separately to the intended reviewer. Keep the laptop awake, plugged in and connected, with VS Code and the task running.

## If the page opens but the catalog fails

Compare [local services](http://127.0.0.1:4177/services) with the forwarded address followed by `/services`. Open the forwarded address in an Incognito window. If it asks for GitHub sign-in, check that port 4177 is public and that you copied the current address. Keep the demo password private.

Older demo builds omitted the tunnel session cookie on data requests. Stop the demo with **Ctrl+C** before updating it. This clears temporary edits and the next run generates a new password.

If you cloned only `feat/launch-readiness`, follow the steps above to open a fresh copy of `main` in a separate folder. This keeps your existing checkout intact. If your demo already uses `main`, run these commands from the repository root.

```powershell
git pull --ff-only
if ($LASTEXITCODE -eq 0) { npm.cmd --prefix frontend run demo }
```

Refresh the forwarded page with **Ctrl+F5**. Check Services, Projects, Equipment and Industries before sending the address to the client.

## Five-minute walkthrough

- Browse service, equipment and project categories. Pick a service, request a quote, select **Fill sample details**, accept the checkbox and submit. Compare the reference on both email previews.
- Open **Admin sign-in**. Look up the reference in **Quotations**, open it and update the status. Try an application from **Careers** and check **Applications**.
- Edit a service, save with **Published on the website** checked and open **View website**. Refresh an existing visitor tab to see the change. Try a draft job or a sample image in **Website library**.

All viewers share the same demo. Published edits and uploaded images can be viewed by people with the link. Use fictional data and approved images only. Online forms send only a test reference, request type and catalog selection to this server. Inboxes use Sample Visitor. Email previews stay in the browser. The website's ordinary phone, email, LinkedIn and WhatsApp links still open their real destinations.

## End the demonstration

Right-click the port and select **Stop Forwarding**, then press **Ctrl+C** in the demo terminal. Stopping forwarding alone leaves the local process running. Stopping the server discards its data, uploads and password. The server stops serving after seven days at most. Connectivity and the tunnel can end earlier. Start the task again for a fresh demo and confirm the new address and password before sharing.

If port 4177 is occupied, stop the earlier demo task first. If the connection fails, check the local website, the forwarded port number and the **Public** visibility setting. Never share a localhost address or your real staff credentials.

[VS Code port forwarding documentation](https://code.visualstudio.com/docs/debugtest/port-forwarding)

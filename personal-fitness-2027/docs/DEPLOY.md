# GitHub Pages deployment

1. In Files, tap the downloaded ZIP to extract. Open the resulting directory. Verify index.html, sw.js, styles.css, the JS modules, WebP assets, icons and manifest sit at its root.
2. In Safari, sign into GitHub. Use Request Desktop Website if needed. Create a new repository on an account where you trust every site sharing the Pages host. Standard free Pages hosting usually requires a public repository. Only application code, assets, documentation and synthetic tests belong there.
3. Choose Add file → Upload files. Select the root files from Files, then commit to main. If the picker cannot upload directories, create each directory with Add file → Create new file using a path such as icons/README.md and a short description. Enter each directory and upload its corresponding contents. Repeat for docs and tests. Another option is extracting the ZIP on a computer and pushing its contents. GitHub will not extract a ZIP uploaded as a single file.
4. Under Settings → Pages choose Deploy from a branch, main and /(root). Save, enable HTTPS and wait for the Pages build to succeed. The project address usually looks like `https://ACCOUNT.github.io/REPOSITORY/`. Include the final slash. Avoid unrelated third-party scripts or redirects.
5. Open the published URL and follow [installation](IPHONE.md). If the shell fails to cache, check filename case, both icon URLs, MIME types, missing assets and HTTPS. All runtime paths resolve relative to this directory.
6. For updates, make a private backup first. Change the version suffix in sw.js and the file list if necessary. Publish all assets together. Finish forms, close other tabs and use Update ready when the new worker has installed. Verify your records. A changed hostname, private session or different Home Screen installation can expose an empty storage container. Restore a private backup if needed.

The source package does not publish itself. No live deployment was performed.

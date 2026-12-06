const fileOpenHelp = document.querySelector("#file-open-help");
if (location.protocol === "file:" && fileOpenHelp) fileOpenHelp.hidden = false;

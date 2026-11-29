const ICON_PATHS = {
    spinner: 'M21 12a9 9 0 1 1-6.219-8.56',
    hourglass: 'M6 3h12 M6 21h12 M7 3v3a4 4 0 0 0 1.2 2.8L12 12l3.8-3.2A4 4 0 0 0 17 6V3 M7 21v-3a4 4 0 0 1 1.2-2.8L12 12l3.8 3.2A4 4 0 0 1 17 18v3',
    download: 'M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4',
    check: 'm5 12 4 4L19 6',
    cross: 'M18 6L6 18 M6 6L18 18'
};

const jobs = document.getElementById("jobs");
const url = window.DownloadApi.getUrl(window.location.search);

async function filesMatch(expected, selected) {
    if (expected.size !== selected.size) return false;
    const buffers = await Promise.all([expected.arrayBuffer(), selected.arrayBuffer()]);
    const [original, copy] = buffers.map(buffer => new Uint8Array(buffer));
    return original.every((byte, index) => byte === copy[index]);
}

async function addJob(url) {
    const row = document.getElementById("download-job").content.firstElementChild.cloneNode(true);
    const icon = row.querySelector(".icon");
    const name = row.querySelector(".name");
    const status = row.querySelector(".status");
    const actions = row.querySelector(".actions");
    const manual = row.querySelector(".manual-download");
    const verify = row.querySelector(".verify-file");
    const retry = row.querySelector(".retry-download");
    const picker = row.querySelector('input[type="file"]');
    name.textContent = url.split("/").pop();
    jobs.appendChild(row);

    function setStatus(state, message, path) {
        row.className = `job ${state}`;
        status.textContent = message;
        icon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    }

    async function prepare() {
        actions.hidden = true;
        setStatus("starting", "Fetching file…", ICON_PATHS.spinner);
        const { state, file } = await window.DownloadApi.prepare(url);
        const ready = state === "ready";
        manual.hidden = !ready;
        verify.hidden = !ready;
        retry.hidden = ready;
        if (!ready) {
            setStatus("error", state === "notfound" ? "File not found" : "Download failed", ICON_PATHS.cross);
            actions.hidden = false;
            return;
        }

        manual.href = URL.createObjectURL(file);
        manual.download = name.textContent;
        picker.onchange = async () => {
            const selected = picker.files[0];
            if (!selected) return;
            picker.value = "";
            verify.disabled = true;
            try {
                if (await filesMatch(file, selected)) {
                    setStatus("verified", "File verified", ICON_PATHS.check);
                    status.focus();
                    actions.hidden = true;
                } else setStatus("error", "File doesn’t match", ICON_PATHS.cross);
            } catch {
                setStatus("error", "Couldn’t read file", ICON_PATHS.cross);
            } finally {
                verify.disabled = false;
            }
        };
        setStatus("waiting", "Waiting for browser…", ICON_PATHS.hourglass);
        manual.click();
        setTimeout(() => {
            setStatus("unverified", "Check your downloads", ICON_PATHS.download);
            actions.hidden = false;
        }, 5000);
    }

    verify.onclick = () => picker.click();
    retry.onclick = prepare;
    await prepare();
}

if (url) addJob(url);
else jobs.appendChild(document.getElementById("download-help").content.cloneNode(true));

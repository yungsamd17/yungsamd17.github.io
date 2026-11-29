window.DownloadApi = {
    converter: {
        plugin: arg => `https://raw.githubusercontent.com/yungsamd17/BetterDiscordAddons/main/Plugins/${arg}/${arg}.plugin.js`,
        theme: arg => `https://raw.githubusercontent.com/yungsamd17/BetterDiscordAddons/main/Themes/${arg}/${arg}.theme.css`,
        url: arg => arg.startsWith("https://") || arg.startsWith("http://") ? arg : `https://raw.githubusercontent.com/yungsamd17/BetterDiscordAddons/main/${arg}`
    },

    validate: url =>
        /^https?:\/\//i.test(url) &&
        (url.indexOf("raw.githubusercontent.com") !== -1 || url.indexOf("github.io") !== -1),

    getUrl: search => {
        const match = /[?&](plugin|theme|url)=([^?&]+)/.exec(search);
        return match ? window.DownloadApi.converter[match[1]](match[2]) : null;
    },

    prepare: async url => {
        if (!window.DownloadApi.validate(url)) return { state: "error" };
        try {
            const response = await fetch(url);
            if (response.status === 200) return { state: "ready", file: await response.blob() };
            return { state: response.status === 404 ? "notfound" : "error" };
        } catch {
            return { state: "error" };
        }
    }
};

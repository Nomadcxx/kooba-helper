# kooba-helper

A userscript for [abook.link](https://abook.link). Thank a release and you get search links under its search string, plus a download button on NZBKing and Easynews.

![The kooba-helper links under a thanked release](docs/img/unlocked.png)

NZBKing is back, so it's the main button. The release in the pictures is made up.

## Install

1. Install [Violentmonkey](https://violentmonkey.github.io/get-it/) or [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open **[kooba-helper.user.js](https://raw.githubusercontent.com/Nomadcxx/kooba-helper/master/kooba-helper.user.js)** and press **Install**.
3. Reload abook.link.

This replaces goobergoblin's Greasy Fork version. If you have Shrek's older copy, delete it in your script manager or you'll get two rows.

## Already have kooba-helper?

Your script manager updates it for you. Violentmonkey checks once a day and installs the new version without telling you. Tampermonkey may ask you to approve it, because the script now runs on NZBKing and Easynews too.

To get it now:

1. Open [the install link](https://raw.githubusercontent.com/Nomadcxx/kooba-helper/master/kooba-helper.user.js).
2. Press the install button (Violentmonkey calls it **Confirm re-installation**). It replaces your old copy.
3. Reload abook.link. **NZBKing** should be the big button on releases you've thanked.

## Get an NZB

1. Press **Say thanks** on a release.
2. Press **NZBKing** or **Easynews**. The search opens in a new tab with a small kooba-helper panel in the corner.
3. Press **Download NZB**.

![The kooba-helper panel on NZBKing](docs/img/panel.png)

You get a file named after the release, with the password inside it for SABnzbd or NZBGet.

| | Account | Sign in |
|---|---|---|
| **NZBKing** | Free | On NZBKing, or with the panel's **Sign in** button |
| **Easynews** | Paid | Your browser asks for your Easynews login |
| **NZBIndex**, **Binsearch** | None | Search links only, no panel |

If one site doesn't have the release, try the next. Some releases are on Easynews and not NZBKing, and the other way round.

## The other buttons

- **Copy title** copies the thread title.
- **Open NZBLNK** hands the title, search string and password to NZBDonkey or nzb-monkey-go.
- **NZBDonkey text** opens a box with all three. Right click the text and choose **Get NZB file**. The box stays open next time if you leave it open.

## Something not working?

- **No links under the search string:** thank the release first, then check your script manager has kooba-helper switched on. Some old posts paste the search string in a text table, and the script can't read those.
- **No panel on NZBKing or Easynews:** open the site from the link in the post. If you search there yourself, you won't see a panel.
- **NZBKing's Sign in button does nothing:** their cookie notice can cover it on a small screen. Answer the notice first.
- **NZBKing won't give you the NZB:** sign in again. NZBKing deletes accounts after 30 days without use.

Still stuck? Post in the [kooba-helper thread](https://abook.link/d/43249).

## Bookmarklet

No script manager? Drag the link on [the bookmarklet page](https://nomadcxx.github.io/kooba-helper/bookmarklet.html) to your bookmarks bar and click it on abook.link. You get the links under the post, without the download panel. Click it again after each reload.

## Privacy

You sign in on NZBKing and Easynews themselves, and kooba-helper doesn't read or store your login. It passes the title and password between your own tabs. The indexers get the search string.

The forum doesn't link to indexers. This script adds the links in your browser, and you choose to install it.

## Credits

- Shrek, rhymesagainsthumanity and pushr wrote the original. pushr made the first Chrome extension. Shrek's BTC: 1ANyHwihu9dL2CZ9LUZ48FdYTzyz8CCCFf
- goobergoblin reworked the password detection in 2025 and kept it on Greasy Fork.
- I (nomadx) ported it to the new forum and added the download panel.

MIT licence.

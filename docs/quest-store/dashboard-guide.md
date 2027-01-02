# Bill's guide: from no account to the Store

Do the parts in order. Each needs Bill's own account, money details or approval, so nobody else should do them. Menu names come from Meta's pages, read on 31 December 2026, and Meta moves them sometimes.

The app is **free**. The only thing for sale is one optional **Supporter** add-on at **$4.99**.

| You will type | Value |
| --- | --- |
| App name | `Night Run` |
| Package name | `city.silver.nightrun.quest` |
| Add-on SKU | `night_run_supporter` (exactly this, all lower case) |
| Add-on type | Durable |
| Add-on price | $4.99 |
| Privacy policy | `https://cphillippe.github.io/Silver-dollar-city/night-run/privacy.html` |

## 1. Developer account, as an individual

1. Sign in at [developers.meta.com](https://developers.meta.com/) with your own Meta account.
2. Create a developer organization. Your own name is the safest choice, because the bank account name must match the developer account name.
3. Verify your account with a payment method or two-factor sign-in.
4. Verify the organization. Meta will not accept the Data Use Checkup or publish the app until this is done.
5. Read and accept the distribution agreement.

## 2. Getting paid, and the W-9

1. Developer Dashboard > **Organization** > **Payment Information** > **Add Payment Information**.
2. Country: United States. Business type: individual.
3. Fill in the W-9 with your legal name and tax number exactly as the IRS has them. **Meta says tax details generally cannot be changed after you submit.**
4. Add the bank account. Use the routing and account numbers, and pick checking or savings correctly.
5. Link that account as the **payee** when the dashboard asks. A paid add-on cannot be saved without it.

What to expect: Meta adds US sales tax on top of $4.99 and keeps 30%, so about **$3.49** a sale reaches you before any processing costs and refunds. Payouts start on the 24th of each month once a month earns $100. Smaller amounts roll over. Meta withholds no income tax, so reporting it is up to you.

## 3. Create the app

1. Dashboard > **Create a New App**. Name it `Night Run`, platform **Meta Horizon Store**. If the name is taken, stop and choose another before making artwork.
2. Copy the **App ID**. It is a long number, and it is not a secret.

## 4. Create the $4.99 Supporter add-on

1. Open the app > **Development** > **All Platform Services** > **Add-ons** > **Create Add-on**.
2. Details: SKU `night_run_supporter`, type **Durable**, application Night Run, **Show in Store off**.
3. Pricing: **$4.99**. After you change a price, it is locked for 30 days.
4. Metadata: name `Night Run Supporter`. Description: `A one-time thank-you to the makers of Night Run. Adds a gold Supporter badge to your Journal and a thank-you line on the finish screen. The whole game is free without it.` **Do not leave the description empty**: without one the game cannot find the item, and it will never offer it.
5. **Publish**.

## 5. Data Use Checkup

Under **Requirements** > **Data Use Checkup**, ask for only these:

| Feature | What to say |
| --- | --- |
| In-app purchases | Offers one optional durable Supporter item after the player finishes, shows its badge, and restores it on a new headset |
| User age group | Asked at each launch, as Mixed Ages requires, so children of 10 to 12 are not offered the purchase. Not saved or sent |
| User ID | Ask for it only if the form requires it with the two above. The game never reads or stores it |

Meta approves these automatically before your first submission and reviews them with the app afterwards. The checkup must be repeated **every year**, or the app is taken off the Store.

## 6. Publish the asset links file (needs your approval)

The installed app will not open without this file at the root of the website. This repo can only publish below `/Silver-dollar-city/`, so **approve one** of these. Neither has been done.

**A. A small second repo (recommended, free).**

1. On GitHub, create a **public** repo named exactly `cphillippe.github.io`.
2. Add an empty file named `.nojekyll`. Without it GitHub Pages hides folders that start with a dot.
3. Add `.well-known/assetlinks.json` with the text printed by `node scripts/quest-pwa.mjs assetlinks <SHA256>`. The fingerprint comes from your signing key and is safe to publish. The key is not.
4. Repo **Settings** > **Pages** > deploy from `main`, folder `/ (root)`.
5. Open `https://cphillippe.github.io/.well-known/assetlinks.json` and check that you see the file. Silver City keeps its own address.

**B. A custom domain for this site.** It costs money each year and changes Silver City's address. Browser saves belong to one address, so players would start fresh. The privacy link and the app would also need rebuilding with the new address.

## 7. Build and upload

1. Follow **Build the app** in [README.md](README.md), using your App ID from part 3.
2. Dashboard > your app > **Builds** > **Upload** > choose `app-release-signed.apk`.
3. Release channel: **Alpha**. Age group: **Mixed Ages**.

## 8. Test it on your headset before submitting

Billing only works in an app installed from Meta, and a test channel counts. This is the one part that could not be tested without your account.

1. Invite yourself to the Alpha channel and install Night Run from there.
2. Make a test user under **Development** > **Test Users**. Meta's test card `4111 1177 1155 2927` always works, and `4111 1193 1540 5122` always fails.
3. Your own developer account sees **$0.01** for the add-on. Customers see the real price.
4. Check each of these:
   - [ ] The whole game plays and nothing asks for money before the finish
   - [ ] At the finish, the thank-you card appears once. **No thanks** shows the normal Good job screen
   - [ ] **Support** opens Meta's own purchase window, and the game comes back in VR afterwards
   - [ ] The failing card charges nothing and the game carries on
   - [ ] After buying, the Journal has the badge and the finish screen says thank you
   - [ ] With Wi-Fi off, the badge is still there
   - [ ] After clearing site data, **Restore purchases** in the B/Y menu brings it back
   - [ ] A child test user is not shown the card, if Meta lets you make one

## 9. Ratings, listing and submit

1. **Content Rating**: fill in the free IARC form. The suggested answers are in [README.md](README.md). Say **yes** to in-app purchases.
2. **App Metadata**: paste the listing from [README.md](README.md). Add the artwork, five headset screenshots and your support contact.
3. **Pricing**: Free.
4. Check that every step has a green tick, then **Submit for Review**. Allow at least two weeks.

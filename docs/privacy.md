---
title: Privacy Policy
permalink: /privacy/
---

# Privacy Policy

_Last updated: December 29, 2026_

K-Pod is made by {{ site.company }} ("we"). This policy explains what happens
to your information when you use the K-Pod app.

## The short version

K-Pod stores two kinds of information about you: your account (the email
address and password you sign in with) and a copy of your library (your
subscriptions, queue, played episodes, playback positions, listening history
and settings), so it can follow you to a new phone. Both are stored with Amazon Web Services in the
United States. We don't run analytics, ads or trackers, and we don't sell or
share data. You can delete your account and everything stored with it in the
app at any time.

## Your account

To use K-Pod you create an account with an email address and a password.
Accounts are handled by Amazon Cognito, a sign-in service run by Amazon Web
Services (AWS), which stores your email address, a scrambled (hashed) form of
your password, an account ID, whether your email is confirmed, and when the
account was created and last signed in. The app never sends your password
itself when you sign in; it uses a challenge-and-response method (SRP) that
proves you know it. We use these details only to sign you in, confirm your
email, change your password and send password reset codes. Those emails are
sent by AWS. AWS's privacy notice applies to how it runs the service:
<https://aws.amazon.com/privacy/>.

## Your synced library

While you're signed in, K-Pod saves a copy of the following to our cloud
storage (Amazon DynamoDB, in AWS's US East (Ohio) region), linked to your
account ID:

- The podcasts you subscribe to (name, author, artwork and feed address, not
  their episode lists)
- Your queue, including each queued episode's details
- Which episodes you've played
- How far into each episode you got (your 500 most recent), so you can pick
  up where you left off on another device
- Your listening history (up to your 300 most recent episodes)
- Your settings, such as playback speed, skip lengths and dark mode.
  Notification choices aren't synced; each phone keeps its own.

This copy is only used to put your library on any phone you sign in to. Only
your signed-in account can read it: every request is checked against your
sign-in before any data is read or written. Data is encrypted in transit
(HTTPS) and at rest. We keep automatic backups for 35 days so a fault can't
wipe your library; a deleted account's data ages out of those backups within
35 days.

**Deleting your account:** in K-Pod, go to **Settings > Delete Account** and
confirm. Your synced library is deleted first, then your account, right away.
Data kept on your phone isn't removed by this; deleting the app removes it.

## What stays on your phone

Your phone also keeps its own copy of your library, so K-Pod works offline,
plus things that never leave it:

- Each podcast's episode list, downloaded from the podcast's own feed
- Your notification choices

Deleting the app deletes all of this. **Settings > Reset All Settings**
resets your settings, and **Listening History** has an option to clear your
history.

## Who the app talks to

To work, K-Pod connects to these services directly from your phone. Like any
website you visit, each of them can see your device's IP address and the
request being made:

- **Apple's podcast directory** (the iTunes Search API): when you search or
  browse on the Discover tab, your search words are sent to Apple to find
  matching shows. Apple's privacy policy applies:
  <https://www.apple.com/legal/privacy/>.
- **Amazon Web Services**: to sign you in and to sync your library, as
  described above.
- **Podcast publishers and their hosting services**: when you subscribe,
  refresh, or play an episode, K-Pod downloads the show's feed, artwork and
  audio from wherever the publisher hosts them. Those hosts may measure
  downloads, as they do for every podcast app.

Requests to Apple and to podcast publishers don't include your name, email
address or account.

## Notifications

New-episode alerts are created on your phone by K-Pod itself, after it checks
your subscriptions in the background. No notification server is involved, and
you can turn alerts off in the app or in iOS Settings.

## Your age

We never ask for your birthday. In places where the law requires apps to check
age (for example Texas, and California from 2027), K-Pod asks Apple for your
**age range** instead, such as "18 or over" or "13 to 17". Apple asks you, or
the parent who manages your Apple Account, before sharing it, and Apple never
gives us a birth date. K-Pod uses the age range on your phone, only to check
that you're old enough to use the app. It isn't sent to our servers or stored
with your account.

## Children

K-Pod isn't directed at children under 13, and we don't knowingly create
accounts for them. If Apple tells K-Pod that you're under 13, the app won't let
you in. If you believe a child has made an account, contact us and we'll delete
it.

## Changes

If this policy changes, we'll update this page and the date at the top. If a
future version of K-Pod collects anything new, we'll describe it here before
it ships.

## Contact

Questions about privacy: [{{ site.contact_email }}](mailto:{{ site.contact_email }})

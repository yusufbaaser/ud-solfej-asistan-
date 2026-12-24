#!/bin/sh
# Gerçek ud referans kayıtlarını indirir → test/cikti/ud_ref/ (repo dışı, .gitignore).
# Lisanslar: Freesound "Oud Motif" serisi (tarane468) CC0; Wikimedia Commons "OUD" (Houssem bettaibi) ve
# "Oud open Strings" CC BY-SA. Yalnız ölçüm için kullanılır, uygulamaya gömülmez.
# Windows'ta curl "CRYPT_E_REVOCATION_OFFLINE" verirse --ssl-no-revoke eklenir.
set -e
D="$(dirname "$0")/../cikti/ud_ref"; mkdir -p "$D"; C="curl -sL --ssl-no-revoke -A ud-tini-test/1.0"
for id in 550873 550874 550875 550876 550877 550878 550879 550880 550881 550882; do
  $C -o "$D/fs_$id.mp3" "https://cdn.freesound.org/previews/550/${id}_5876986-hq.mp3"; done
$C -o "$D/commons_OUD.ogg" "https://upload.wikimedia.org/wikipedia/commons/0/03/OUD.ogg"
$C -o "$D/commons_open.ogg" "https://commons.wikimedia.org/wiki/Special:FilePath/Oud_open_Strings.ogg"
echo "indirildi: $D (WAV'a çevirmek için README'ye bak)"

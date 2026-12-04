# Java 25 (LTS). The tag pins the JDK deliberately - see the maven `ignore` entry in
# homelab-infra's terraform/github/kalpak44/dependabot.yml, which keeps Dependabot from
# walking this onto a non-LTS Java.
FROM maven:3.9.16-eclipse-temurin-25 AS pdf-builder

WORKDIR /app

# Resolve dependencies against the POM alone first, so editing src/ or data/ reuses this
# layer instead of re-downloading the world on every build.
COPY cv-pdf-generator/pom.xml ./cv-pdf-generator/
RUN mvn -B -Dmaven.repo.local=/tmp/mvn-repo -f cv-pdf-generator/pom.xml \
    dependency:go-offline

COPY cv-pdf-generator/src ./cv-pdf-generator/src
COPY cv-pdf-generator/data ./cv-pdf-generator/data

# Tests run here on purpose. This stage is what actually produces the shipped PDF, so
# skipping them meant the image could be built from code whose tests fail - and they are
# the only thing asserting that the PDF renders at all. They add about three seconds.
RUN RESUME_DATA_DIR=cv-pdf-generator/data \
    mvn -B -Dmaven.repo.local=/tmp/mvn-repo -f cv-pdf-generator/pom.xml \
    verify exec:java \
    -Dexec.mainClass=online.pavelusanli.resume.ResumeApp \
    -Dexec.args="build /tmp/resume.pdf"

# A zero-byte or missing PDF would otherwise be copied into the site and served as a
# broken download; the build must fail here instead.
RUN test -s /tmp/resume.pdf && head -c 5 /tmp/resume.pdf | grep -q '^%PDF-'

# Node 24 (LTS), matching verify-web in the publish workflow. Dependabot moved this to 26
# and the agent merged it, which left the shipped bundle built on a runtime CI never
# exercised. The node major is held in dependabot.yml for the same reason as maven's.
FROM node:24-slim AS web-builder

WORKDIR /app/web-page-app

COPY web-page-app/package.json web-page-app/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY web-page-app/src ./src
COPY web-page-app/public ./public
COPY web-page-app/vite.config.js web-page-app/react-router.config.js web-page-app/eslint.config.js ./
COPY --from=pdf-builder /tmp/resume.pdf ./public/assets/resume.pdf

# The container resolves "localhost" to ::1 first, but the prerender build's preview
# server and its own client disagree on that address, so the client's request to
# 127.0.0.1 gets refused. Forcing IPv4 first makes both sides bind/connect to the
# same address.
ENV NODE_OPTIONS=--dns-result-order=ipv4first
RUN npm run build

# `-slim` is the same nginx runtime without the optional modules (image-filter, xslt,
# geoip, njs, acme); those pull in libexpat, tiff and nghttp2, none of which this site uses.
FROM nginx:1.31-alpine-slim

# pcre2 10.48-r0 in this tag carries CVE-2026-103111, fixed in 10.49-r0, which Alpine
# v3.24 already publishes; the nginx tag has simply not been rebuilt with it yet. Pull
# the fix in here rather than waiting on the publisher. The soname is unchanged across
# the patch and nginx still loads it, so this becomes a no-op once the tag catches up.
#
# zlib 1.3.2-r0 in the same tag carries CVE-2026-85091 (High), fixed in 1.3.2-r1, which
# Alpine v3.24 also publishes; pull that in for the same reason.
#
# libcrypto3/libssl3 in the same tag carry the 3.5-series openssl CVEs. The tag ships
# 3.5.9-r1 while Alpine v3.24 publishes 3.5.10-r0: CVE-2026-124709 and CVE-2026-107493
# are fixed in 3.5.9-r2, and CVE-2026-107494, CVE-2026-121482, CVE-2026-84786 and
# CVE-2026-120666 in 3.5.10-r0. The soname is unchanged (libcrypto.so.3, libssl.so.3),
# so this is the same patch-level pull.
#
# busybox, busybox-binsh and ssl_client in the same tag carry CVE-2026-140044 (High),
# fixed in 1.37.0-r32, which Alpine v3.24 publishes.
RUN apk upgrade --no-cache pcre2 zlib libcrypto3 libssl3 \
    busybox busybox-binsh ssl_client

WORKDIR /usr/share/nginx/html

RUN rm -rf ./*

COPY --from=web-builder /app/web-page-app/build/client /usr/share/nginx/html
COPY web-page-app/docker/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

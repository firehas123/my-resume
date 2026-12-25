# Java + a virtual screen (Xvfb) for capturing Swing windows.
# JDK=8 for old projects that still use javax.xml.bind (JAXB).
ARG JDK=17
FROM eclipse-temurin:${JDK}-jdk-jammy
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      xvfb xdotool x11-utils imagemagick maven fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
# Helper: shot <window name> <file> saves one window's pixels as PNG.
RUN printf '#!/bin/sh\nid=$(xdotool search --name "^$1$" | tail -1)\nimport -window "$id" "$2"\n' > /usr/local/bin/shot && chmod +x /usr/local/bin/shot
ENV DISPLAY=:99

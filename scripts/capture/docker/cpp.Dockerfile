# C/C++ compiler plus Python (for the small pseudo-terminal recorder).
FROM gcc:13
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends python3 \
    && rm -rf /var/lib/apt/lists/*

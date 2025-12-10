FROM registry.nevis.sina.com.cn/golden-image/python:3.13.11-slim-bookworm

WORKDIR /app

# Use TUNA mirrors for apt (faster in China) and configure pip to use TUNA PyPI mirror
RUN set -eux; \
    printf '%s\n' \
        'deb http://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm main contrib non-free' \
        'deb-src http://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm main contrib non-free' \
        'deb http://mirrors.tuna.tsinghua.edu.cn/debian-security bookworm-security main contrib non-free' \
        'deb-src http://mirrors.tuna.tsinghua.edu.cn/debian-security bookworm-security main contrib non-free' \
        'deb http://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm-updates main contrib non-free' \
        'deb-src http://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm-updates main contrib non-free' \
    > /etc/apt/sources.list; \
    apt-get update;

# Install system dependencies (needed for mysqlclient or other C extensions if any)
RUN apt-get install -y \
    build-essential \
    default-libmysqlclient-dev \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

# Configure pip to use TUNA PyPI mirror (so `pip install` uses the mirror)
RUN mkdir -p /etc && printf '[global]\nindex-url = https://pypi.tuna.tsinghua.edu.cn/simple\n' > /etc/pip.conf

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Expose port
EXPOSE 8000

# ENV HTTP_PROXY=http://127.0.0.1
# ENV HTTPS_PROXY=http://127.0.0.1
ENV NO_PROXY=127.0.0.1,localhost

# Command to run the application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

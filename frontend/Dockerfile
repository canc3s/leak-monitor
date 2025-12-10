# Build Stage
FROM registry.nevis.sina.com.cn/golden-image/node:25-alpine as build

WORKDIR /app

COPY package*.json ./
# Use a faster registry mirror inside China to speed up `npm install`
RUN npm config set registry https://registry.npmmirror.com/ \
	&& npm config set registry https://registry.npmmirror.com/ && npm install

COPY . .
RUN npm run build

# Production Stage
FROM registry.nevis.sina.com.cn/golden-image/nginx:1.29.3-alpine

# Copy built assets from build stage
COPY --from=build /app/dist /usr/share/nginx/html

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

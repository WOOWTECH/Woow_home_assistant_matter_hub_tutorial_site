# Static public site image. Authoring inputs remain excluded by .dockerignore.
FROM nginx:alpine

WORKDIR /usr/share/nginx/html
RUN rm -rf ./*

# Hub, manuals, 404, and all 22 generated chapter pages in both site roots.
COPY *.html ./
COPY en/*.html ./en/

# Public assets and publication metadata only. scripts/, data/, chapters.json,
# plans, credentials, and test fixtures are authoring inputs and stay outside.
COPY assets ./assets
COPY robots.txt sitemap.xml LICENSE ./
COPY en/sitemap.xml ./en/sitemap.xml

RUN printf 'server {\n\
  listen 80;\n\
  root /usr/share/nginx/html;\n\
  index index.html;\n\
  error_page 404 /404.html;\n\
  location / { try_files $uri $uri/ =404; }\n\
  location ~* \\.(png|jpg|jpeg|svg|css|js)$ { expires 7d; add_header Cache-Control "public"; }\n\
}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 80

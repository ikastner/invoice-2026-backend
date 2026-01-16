# Stage 1: Build
FROM node:24-alpine AS api-builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies (including dev dependencies for build)
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Stage 2: Production
FROM node:24-alpine AS api

WORKDIR /app

# Install dependencies for Puppeteer/Chromium + Ghostscript pour PDF/A-3
# Ghostscript inclut ses propres profils ICC dans /usr/share/ghostscript/iccprofiles/
RUN apk add nss \
    freetype \
    freetype-dev \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    font-noto-emoji \
    udev \
    ttf-opensans \
    ghostscript \
    && rm -rf /var/cache/apk/*


# Copy built application from builder stage
COPY --from=api-builder /app/dist ./dist

# Copy package files for production dependencies
COPY --from=api-builder /app/package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev && npm cache clean --force

# Create directory for uploads (logos, PDFs)
RUN mkdir -p /app/uploads/logos /app/uploads/pdfs

# Expose port
EXPOSE 3000

# Set NODE_ENV to production
ENV NODE_ENV=production

# Run the application
CMD ["npm", "run", "start:prod"]

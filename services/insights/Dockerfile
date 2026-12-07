# The Insights service's image (md/plans/insights-service-plan.md, Part 1).
#
# Built from this folder alone (docker build services/insights), so nothing
# else in the repository can end up inside it. The bank's own base image, so
# its layers are already on the machine; no npm ci, because the service uses
# only Node's own modules.
FROM node:26-bookworm-slim

WORKDIR /app

# Only the two files the service runs, named one by one.
COPY insights.js server.js ./

# Inside a container it has to listen beyond itself; the deploy (Kubernetes,
# Render) still decides who can reach it. INSIGHTS_SECRET comes from the
# deploy too, never from the image.
ENV HOST=0.0.0.0
ENV PORT=4175
EXPOSE 4175

# Never as root.
USER node

# The container's own check, the same address the deploys probe.
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:'+(process.env.PORT||4175)+'/health/live',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]

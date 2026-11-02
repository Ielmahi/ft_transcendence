FROM hashicorp/vault:1.17

RUN apk add --no-cache jq

COPY infra/vault/config.hcl /etc/vault/config.hcl
COPY infra/vault/policies/ /etc/vault/policies/
COPY infra/vault/scripts/entrypoint.sh /scripts/entrypoint.sh

EXPOSE 8200
ENTRYPOINT []
CMD ["sh", "/scripts/entrypoint.sh"]

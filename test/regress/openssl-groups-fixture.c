#include "goahead.h"
#include "../../src/openssl.c"

/*
    Print the negotiated TLS 1.3 group or "refused".
 */
static void handshake(cchar *offered)
{
    SSL_CTX *clientCtx;
    SSL     *client, *server;
    BIO     *clientBio, *serverBio;
    cchar   *name;
    int     i, cdone, sdone;

    clientCtx = SSL_CTX_new(TLS_client_method());
    SSL_CTX_set_min_proto_version(clientCtx, TLS1_3_VERSION);
    SSL_CTX_set_verify(clientCtx, SSL_VERIFY_NONE, NULL);
    if (SSL_CTX_set1_groups_list(clientCtx, offered) != 1) {
        printf("%s unsupported\n", offered);
        SSL_CTX_free(clientCtx);
        ERR_clear_error();
        return;
    }
    client = SSL_new(clientCtx);
    server = SSL_new(sslctx);
    BIO_new_bio_pair(&clientBio, 0, &serverBio, 0);
    SSL_set_bio(client, clientBio, clientBio);
    SSL_set_bio(server, serverBio, serverBio);
    SSL_set_connect_state(client);
    SSL_set_accept_state(server);

    for (i = 0, cdone = sdone = 0; i < 100 && !(cdone && sdone); i++) {
        if (!cdone && SSL_do_handshake(client) == 1) {
            cdone = 1;
        }
        if (!sdone && SSL_do_handshake(server) == 1) {
            sdone = 1;
        }
    }
    name = (cdone && sdone) ? SSL_get0_group_name(server) : NULL;
    printf("%s %s\n", offered, name ? name : "refused");
    SSL_free(client);
    SSL_free(server);
    SSL_CTX_free(clientCtx);
    ERR_clear_error();
}

int main(int argc, char **argv)
{
    char path[1024];
    int  i;

    if (argc < 3) {
        fprintf(stderr, "usage: openssl-groups CERTS_DIR GROUPS...\n");
        return 1;
    }
    fmt(path, sizeof(path), "%s/test.crt", argv[1]);
    websSetSslCertFile(path);
    fmt(path, sizeof(path), "%s/test.key", argv[1]);
    websSetSslKeyFile(path);

    if (sslOpen() < 0) {
        printf("sslOpen failed\n");
        sslClose();
        return 0;
    }
    printf("sslOpen ok\n");
    for (i = 2; i < argc; i++) {
        handshake(argv[i]);
        fflush(stdout);
    }
    sslClose();
    return 0;
}

CREATE TABLE public.service (
	serviceid varchar NOT NULL,
	servicename varchar NOT NULL,
	description varchar NULL,
	CONSTRAINT service_pk PRIMARY KEY (serviceid)
);

CREATE TABLE public."user" (
	username varchar NOT NULL,
	"password" varchar NOT NULL,
	email varchar NOT NULL,
	description varchar NULL,
	CONSTRAINT user_pk PRIMARY KEY (username)
);

CREATE TABLE public.priv (
	priv varchar NOT NULL,
	description varchar NULL,
	CONSTRAINT priv_pk PRIMARY KEY (priv)
);

CREATE TABLE public.privgrant (
	username varchar NOT NULL,
	priv varchar NOT NULL,
	grant_by varchar,
	CONSTRAINT privgrant_pk PRIMARY KEY (username, priv),
	CONSTRAINT privgrant_grantby_fk FOREIGN KEY (grant_by) REFERENCES public."user"(username) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT privgrant_priv_fk FOREIGN KEY (priv) REFERENCES public.priv(priv) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT privgrant_user_fk FOREIGN KEY (username) REFERENCES public."user"(username) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE public.physicalserver (
	server_name varchar NOT NULL,
	description varchar NULL,
	spec varchar NULL,
	CONSTRAINT physicalserver_pk PRIMARY KEY (server_name)
);

CREATE TABLE public."server" (
	server_name varchar NOT NULL,
	physical_server_name varchar NULL,
	ip varchar NOT NULL,
	"description" varchar NULL,
	CONSTRAINT server_pk PRIMARY KEY (server_name),
	CONSTRAINT server_unique_ip UNIQUE (ip),
    CONSTRAINT server_physicalserver_fk FOREIGN KEY (physical_server_name) REFERENCES public.physicalserver(server_name) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE public.serveon (
	server_name varchar NOT NULL,
	service_name varchar NOT NULL,
	port int4 NOT NULL,
	"domain" varchar NULL,
	npm_proxied bool NULL,
	ipaddr varchar NOT NULL,
	CONSTRAINT serveon_check CHECK (((port >= 1) AND (port <= 65535))),
	CONSTRAINT serveon_pk PRIMARY KEY (server_name, service_name, port),
	CONSTRAINT serveon_unique_domain UNIQUE (domain),
	CONSTRAINT serveon_server_fk FOREIGN KEY (server_name) REFERENCES public."server"(server_name) ON DELETE CASCADE ON UPDATE CASCADE,
	CONSTRAINT serveon_service_fk FOREIGN KEY (service_name) REFERENCES public.service(serviceid) ON DELETE CASCADE ON UPDATE CASCADE
);
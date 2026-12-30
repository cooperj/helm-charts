# mosquitto

MQTT hosted by your Kubernetes cluster using [Eclipse Mosquitto](https://mosquitto.org/), with password authentication and optional WebSockets, Traefik routes, cert-manager TLS and External Secrets.

By default every client needs a username and password, and an access control list (ACL) limits which topics each user can use. [Anonymous access](#anonymous-access) can be turned on. To cope with failures, Kubernetes restarts or moves the broker; see [How failover works](#how-failover-works).

## Source

| | Who | Links |
|---|---|---|
| Service | [Eclipse Foundation](https://www.eclipse.org/), as the Eclipse Mosquitto project | [Website](https://mosquitto.org/), [source](https://github.com/eclipse-mosquitto/mosquitto) |
| Base Container(s) | **Official.** [`eclipse-mosquitto`](https://hub.docker.com/_/eclipse-mosquitto) is a Docker Official Image maintained by the Eclipse Foundation | [Image definition](https://github.com/docker-library/official-images/blob/master/library/eclipse-mosquitto), [Dockerfiles](https://github.com/eclipse-mosquitto/mosquitto/tree/master/docker) |

The broker, the init container and the password reloader all run this one image.

## Quick start

These steps use `mosquitto` as both the release name and the namespace. See [Dependencies](#dependencies) for what you need first.

### 1. Create a password file

On either your dev machine (i.e. laptop) you need to create the passwords for MQTT before it can be deployed.

```sh
mkdir /tmp/mqtt/work
cd /tmp/mqtt
docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD:/work" -w /work eclipse-mosquitto:2.1.4-alpine \
  mosquitto_passwd -c passwd alice
```

You are asked for a password, and a file called `passwd` is written to the current directory. Then add a second user, `bob`. Leave out `-c` this time, because it would overwrite the file:

```sh
docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD:/work" -w /work eclipse-mosquitto:2.1.4-alpine \
  mosquitto_passwd passwd bob
```

If you use Home Assistant, add a `homeassistant` user the same way. It can [access every topic](#access-control).

### 2. Store it in a Secret

```sh
kubectl create namespace mosquitto
kubectl create secret generic mosquitto-auth --from-file=passwd --namespace mosquitto
```

The pod does not start until this Secret exists.

### 3. Install the chart

```sh
helm repo add joshc https://charts.joshc.uk
helm repo update
helm install mosquitto joshc/mosquitto --namespace mosquitto
```

### 4. Check it works

Replace `ALICE_PASSWORD`, then publish a message and read it back:

```sh
kubectl exec --namespace mosquitto deploy/mosquitto -c mosquitto -- \
  mosquitto_pub -u alice -P 'ALICE_PASSWORD' -t alice/test -m hello -r

kubectl exec --namespace mosquitto deploy/mosquitto -c mosquitto -- \
  mosquitto_sub -u alice -P 'ALICE_PASSWORD' -t alice/test -C 1 -W 5
```

The second command prints `hello`. A wrong username or password gives `Connection Refused: not authorised`.

Clients inside the cluster can now connect to `mosquitto.mosquitto.svc`, port 1883.

## Dependencies

| Dependency | Needed for |
|---|---|
| Kubernetes, Helm, `kubectl` | Required |
| Docker | Required to create the password file in the quick start |
| A default StorageClass | Required while `persistence.enabled` is `true` |
| [Traefik](https://traefik.io/traefik/) with matching entry points | Optional: the `traefik.*` routes |
| [cert-manager](https://cert-manager.io/) with an issuer | Optional: `certificate.enabled` |
| [External Secrets Operator](https://external-secrets.io/) with a secret store | Optional: `externalSecret.enabled` |
| A load balancer provider, such as [MetalLB](https://metallb.io/) | Optional: `service.type: LoadBalancer` |

The chart has no subcharts and installs none of these for you.

## Argo CD

Create the `mosquitto-auth` Secret first (quick start steps 1 and 2), or use External Secrets. Then apply:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: mosquitto
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://charts.joshc.uk
    chart: mosquitto
    targetRevision: 0.*
    helm:
      valuesObject: {} # your values go here
  destination:
    server: https://kubernetes.default.svc
    namespace: mosquitto
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions:
      - CreateNamespace=true
```

The data volume is marked so that Argo CD does not prune it.

## Overriding dependencies

| Dependency | Use your own | Do without |
|---|---|---|
| Storage class | `persistence.storageClassName`, or `persistence.existingClaim` | `persistence.enabled: false` |
| Password Secret | `auth.existingSecret` and `auth.passwordKey` | Not possible |
| Secret store | `externalSecret.storeRef` and `externalSecret.remoteKey` | `externalSecret.enabled: false` |
| Certificate issuer | `certificate.issuerRef` | `certificate.enabled: false`, and set `secretName` on the encrypted routes |
| Traefik | `entryPoint` on each route | `service.type: LoadBalancer` or `NodePort` (unencrypted) |
| Container image | `image.repository` and `image.tag` | Not possible |

A replacement image must provide `sh`, the Mosquitto command-line tools and the plugins under `/usr/lib`. If you use an unofficial one, check who builds it.

## Must change

Before installing, provide a password file in the `mosquitto-auth` Secret ([quick start](#quick-start)).

If you turn on one of these features, also set:

| Feature | Set |
|---|---|
| `traefik.tls` | `traefik.tls.host` |
| `traefik.websockets` | `traefik.websockets.host` |
| `traefik.websocketsSecure` | `traefik.websocketsSecure.host`, unless it matches `traefik.tls.host` |
| `certificate` | `certificate.issuerRef`, unless you have a `ClusterIssuer` called `letsencrypt` |
| `externalSecret` | `externalSecret.storeRef` and `externalSecret.remoteKey`, unless they match your setup |

## Could change

| Value | Default | What it does |
|---|---|---|
| `auth.existingSecret` | `<fullname>-auth` | Secret holding the password file |
| `auth.passwordKey` | `passwd` | Key in that Secret |
| `auth.anonymous.enabled` | `false` | Allow clients without a username or password |
| `auth.anonymous.acl` | `topic readwrite public/#` | What anonymous clients can access |
| `acl` | See [Access control](#access-control) | Access control rules |
| `websockets.enabled` | `false` | Serve WebSockets on port 9001 |
| `service.type` | `ClusterIP` | `LoadBalancer` or `NodePort` to expose the broker |
| `service.annotations` | `{}` | Annotations for the Service |
| `extraConfig` | empty | Extra lines for `mosquitto.conf` |
| `persistence.enabled` | `true` | Keep retained messages and sessions across restarts |
| `persistence.size` | `1Gi` | Size of the volume |
| `persistence.storageClassName` | cluster default | Storage class for the volume |
| `persistence.existingClaim` | empty | Use a volume claim you already have |
| `failover.tolerationSeconds` | `30` | How long to wait before moving off a failed node |
| `resources` | 10m CPU, 32Mi memory, 128Mi limit | Broker resources |

`<fullname>` is the release name if it contains `mosquitto`, and `<release>-mosquitto` otherwise. With a different release name or namespace, adjust the commands above to match.

To see every value, run `helm show values joshc/mosquitto`.

## Managing users

To add a user or change a password, edit your `passwd` file as in step 1, then update the Secret:

```sh
kubectl create secret generic mosquitto-auth --from-file=passwd --namespace mosquitto \
  --dry-run=client -o yaml | kubectl apply -f -
```

To remove `bob`, use `mosquitto_passwd -D passwd bob` and update the Secret in the same way.

The broker reloads the file by itself. Allow a minute or two for Kubernetes to deliver the change.

### Using External Secrets instead

If you run [External Secrets Operator](https://external-secrets.io/), skip step 2. Save the **whole contents** of the `passwd` file in your secret store, then set:

```yaml
externalSecret:
  enabled: true
  storeRef:
    name: my-secret-source
    kind: ClusterSecretStore
  remoteKey: mosquitto-passwd # name of the entry in your store
```

Changes made in the store arrive after `externalSecret.refreshInterval`, which is one hour by default.

## Access control

By default:

| User | Can access |
|---|---|
| `homeassistant` | Every topic, except the broker's own `$SYS` topics |
| Any other user, for example `alice` | Read and write `alice/#`<br>Write `homeassistant/+/alice/#` (Home Assistant discovery)<br>Read `homeassistant/status` |

For discovery to work, the device's discovery topic must include its username, for example `homeassistant/switch/alice/relay/config`.

To change the rules, set `acl` in your values file. It **replaces** the default list, so include every rule you want to keep. See the [ACL file format](https://mosquitto.org/man/mosquitto-conf-5.html).

## Anonymous access

Off by default. To let clients connect without a username or password:

```yaml
auth:
  anonymous:
    enabled: true
```

Anonymous clients can then read and write `public/#`, and read `homeassistant/status`. Users with passwords keep their own access, and a username with a missing or wrong password is still refused.

To give anonymous clients different access, set `auth.anonymous.acl`. Use only `topic` lines:

```yaml
auth:
  anonymous:
    enabled: true
    acl: |
      topic read public/#
      topic write sensors/outdoor
```

Anyone who can reach the broker can use this access, including from outside the cluster if you turn on a Traefik route or change `service.type`. The password Secret is still required.

## Ways to connect

| Connection | Encrypted | From | How to turn it on |
|---|---|---|---|
| MQTT, port 1883 | No | Inside the cluster | Always on |
| MQTT, port 1883 | No | Outside the cluster | `service.type` or `traefik.plain` |
| MQTT over TLS | Yes | Outside the cluster | `traefik.tls` |
| WebSockets (`ws://`), port 9001 | No | Inside the cluster | `websockets.enabled` |
| WebSockets (`ws://`) | No | Outside the cluster | `websockets.enabled` with `service.type` or `traefik.websockets` |
| Secure WebSockets (`wss://`) | Yes | Outside the cluster | `websockets.enabled` and `traefik.websocketsSecure` |

Every connection uses the same users and access rules.

**Unencrypted connections send passwords in clear text.** Only use them on a network you trust.

### Without Traefik

To give the broker its own address on your network:

```yaml
service:
  type: LoadBalancer # or NodePort
websockets:
  enabled: true # optional
```

This needs a cluster that can provide load balancers, for example with [MetalLB](https://metallb.io/). It opens every port the broker has on, and nothing is encrypted.

### With Traefik

Each route needs a matching entry point in [Traefik](https://traefik.io/traefik/). This example turns on both encrypted routes, using [cert-manager](https://cert-manager.io/) to issue the certificate:

```yaml
websockets:
  enabled: true
traefik:
  tls:
    enabled: true
    entryPoint: mqtts # your Traefik entry point
    host: mqtt.example.com
  websocketsSecure:
    enabled: true
    entryPoint: websecure
    host: mqtt-ws.example.com # defaults to the tls host
certificate:
  enabled: true
  issuerRef:
    name: letsencrypt # your issuer
    kind: ClusterIssuer
```

Clients then connect to `mqtt.example.com` on your `mqtts` port, or to `wss://mqtt-ws.example.com`.

For the unencrypted routes, enable `traefik.plain` (MQTT) or `traefik.websockets` (`ws://`, which also needs a `host`). If your Traefik redirects HTTP to HTTPS, `ws://` will not work through it.

If you manage certificates yourself, leave `certificate.enabled` off and set `secretName` on each encrypted route to your TLS Secret.

## How failover works

There is one broker pod and no standby. When it fails, Kubernetes starts it again, on another node if necessary. Clients are disconnected in the meantime and must reconnect, using the same address.

Do not add replicas. Mosquitto does not support clustering, so each copy would be a separate broker that does not see the others' messages.

### If the broker crashes

Kubernetes restarts the container on the same node, usually within seconds. Repeated crashes make it wait longer between attempts.

### If a node fails

1. Kubernetes stops hearing from the node and marks it unreachable, after about 50 seconds by default.
2. It waits a further `failover.tolerationSeconds` (30 by default), then evicts the pod.
3. A replacement pod is created. It starts once it can use the data volume.
4. When the new pod is ready, the Service sends clients to it. The readiness check runs every 30 seconds.

How long step 3 takes depends on your storage:

| Storage | What to expect |
|---|---|
| Network file storage, such as NFS | The new pod can usually start straight away, for an outage of about 2 minutes |
| Replicated or cloud block storage, such as Longhorn or Ceph | The failed node still holds the volume. By default Kubernetes forces it free after 6 more minutes, if the storage driver allows it, for an outage of about 8 minutes |
| Node-local storage, such as `local-path` | The pod cannot move. The broker is down until the node returns |
| None (`persistence.enabled=false`) | The new pod starts straight away, with no saved data |

These times are estimates from Kubernetes defaults and have not been measured with this chart. Test by powering off the node that runs the broker.

If block storage is slow to release the volume and you are **certain** the node is powered off, you can speed up recovery with the [`out-of-service` taint](https://kubernetes.io/docs/concepts/cluster-administration/node-shutdown/#non-graceful-node-shutdown). Remove the taint once the node is healthy again.

### What data survives

Passwords and access rules are stored in Kubernetes, so they are not affected.

Retained messages, subscriptions and queued messages are held in memory and saved to the volume every 30 minutes, and when the broker shuts down cleanly. A crash or node failure **loses changes made since the last save**. To save more often:

```yaml
extraConfig: |
  autosave_interval 60
```

### Planned restarts

Upgrades and node drains stop the old pod before starting the new one. The broker saves its data on the way out, so clients only see a short disconnection.

## Uninstalling

The data volume is kept. Delete it yourself if you no longer want it.

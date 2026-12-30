# hello-container

A configurable "hello world" web server, for testing that a cluster can run and reach an application.

## Source

| | Who | Links |
|---|---|---|
| Service | [Josh Cooper](https://github.com/cooperj) | [Source](https://github.com/cooperj/hello-container) |
| Base Container(s) | `ghcr.io/cooperj/hello-container` is published by the application's author (Josh Cooper) | [Dockerfile](https://github.com/cooperj/hello-container/blob/HEAD/Dockerfile) |

## Quick start

```sh
helm repo add joshc https://charts.joshc.uk
helm repo update
helm install hello-container joshc/hello-container --namespace hello-container --create-namespace
kubectl port-forward --namespace hello-container svc/hello-container 3000:3000
```

Then open http://127.0.0.1:3000.

## Dependencies

| Dependency | Needed for |
|---|---|
| Kubernetes, Helm, `kubectl` | Required |

The chart has no subcharts and needs no other software in the cluster.

## Argo CD

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: hello-container
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://charts.joshc.uk
    chart: hello-container
    targetRevision: 1.*
    helm:
      valuesObject:
        env:
          NAME: "My Cluster"
  destination:
    server: https://kubernetes.default.svc
    namespace: hello-container
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions:
      - CreateNamespace=true
```

## Overriding dependencies

There are no dependencies to swap. To use a different image, such as a copy in your own registry, set `image.repository` and `image.tag`, plus `imagePullSecrets` if it is private.

## Must change

Nothing. The defaults install a working server.

## Could change

| Value | Default | What it does |
|---|---|---|
| `env.NAME` | `My Cluster` | Name passed to the page |
| `env.MESSAGE` | A prompt to override it | Message passed to the page |
| `env.EMOJI` | `🤖` | Emoji passed to the page |
| `env.PORT` | `3000` | Port the container listens on |
| `service.type` | `ClusterIP` | Kubernetes Service type |
| `service.port` | `3000` | Port the Service listens on |
| `replicaCount` | `1` | Number of pods |
| `image.tag` | The chart's `appVersion` | Image version |
| `resources` | `{}` | CPU and memory requests and limits |
| `nodeSelector`, `tolerations`, `affinity` | empty | Where pods are scheduled |
| `podAnnotations`, `podSecurityContext`, `securityContext` | `{}` | Extra pod and container settings |

Leave `serviceAccount.create` set to `false`: the chart has no ServiceAccount template, so turning it on leaves pods referring to an account that does not exist. To use an account you already have, set `serviceAccount.name`.

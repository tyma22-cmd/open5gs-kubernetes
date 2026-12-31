# open5gs-kubernetes

A 5G Standalone core network (Open5GS) and a simulated radio access network
(UERANSIM), deployed on Kubernetes.

**Status: work in progress.** The roadmap below shows what works today.

## Goal

Run a complete 5G SA network on Kubernetes, from the subscriber database to a
simulated phone that registers, opens a data session and reaches the Internet.
Then make it observable and deploy it the way production platforms are deployed:
with Helm and GitOps.

## Architecture

```mermaid
flowchart LR
    UE["UE (UERANSIM)"] -- radio, simulated --> GNB["gNB (UERANSIM)"]
    GNB -- "N2 (NGAP over SCTP)" --> AMF
    GNB -- "N3 (GTP-U)" --> UPF
    AMF --> SMF
    SMF -- "N4 (PFCP)" --> UPF
    AMF --> AUSF --> UDM --> UDR
    SMF --> PCF
    UDR --> DB[(MongoDB)]
    NRF[NRF: service registry]
    UPF -- N6 --> NET((Internet))
```

| Component | Role |
|---|---|
| NRF | Registry: each network function registers and finds the others |
| AMF | Registration and mobility of the phones |
| SMF / UPF | Data sessions: the SMF decides, the UPF forwards the packets |
| AUSF / UDM / UDR | Authentication and subscriber data |
| PCF | Policies and quality of service |
| MongoDB | Subscriber database, on a persistent volume |
| UERANSIM | Simulated gNB and phone (UE) |

## Roadmap

- [x] MongoDB with a persistent volume
- [x] NRF and the control-plane functions
- [x] AMF, SMF and UPF
- [ ] UERANSIM gNB and UE: registration, PDU session, `ping` to the Internet
- [ ] Monitoring with Prometheus and Grafana
- [ ] Helm chart
- [ ] GitOps deployment with Argo CD
- [ ] CI: manifest validation with GitHub Actions

## Environment

- Kubernetes: k3s on an Ubuntu virtual machine
- Short experiments: Killercoda playground

## Running on Killercoda

A Killercoda playground lasts about one hour, so everything below has to be
done again in each new session. Run the commands one at a time.

### 1. Enable SCTP in Cilium

The playground uses Cilium as its network plugin. Cilium drops SCTP packets
unless SCTP support is turned on, and the N2 interface between the gNB and
the AMF runs over SCTP. Without this step, the gNB stays on
`Trying to establish SCTP connection...` and then times out, while every
other link of the core works.

```bash
kubectl -n kube-system patch configmap cilium-config --type merge -p '{"data":{"enable-sctp":"true"}}'
kubectl -n kube-system rollout restart ds/cilium
kubectl -n kube-system rollout status ds/cilium
```

Do this before deploying the core: pods created earlier keep the old setting
until they are restarted.

### 2. Deploy the core and the gNB

```bash
git clone https://github.com/tyma22-cmd/open5gs-kubernetes.git
cd open5gs-kubernetes
kubectl apply -f k8s/mongodb.yaml
kubectl wait -n open5gs --for=condition=Available deploy/mongodb --timeout=180s
kubectl apply -f k8s/
kubectl wait -n open5gs --for=condition=Available deploy --all --timeout=300s
```

### 3. Add the test subscriber

```bash
kubectl exec -n open5gs deploy/mongodb -- mongosh open5gs --quiet --eval "$(cat scripts/add-subscriber.js)"
```

### 4. Check the gNB

The gNB may start before the AMF is ready. Restart it once the core is up,
then read its logs:

```bash
kubectl rollout restart -n open5gs deploy/gnb
kubectl logs -n open5gs deploy/gnb
```

Expected: `NG Setup procedure is successful`.

## Author

Maty Ngom, telecommunications and networks engineering student.

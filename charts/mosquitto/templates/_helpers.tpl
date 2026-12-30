{{- define "mosquitto.fullname" -}}
{{- $name := .Release.Name -}}
{{- if not (contains .Chart.Name $name) -}}
{{- $name = printf "%s-%s" .Release.Name .Chart.Name -}}
{{- end -}}
{{- $name | trunc 50 | trimSuffix "-" -}}
{{- end -}}

{{- define "mosquitto.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end -}}

{{- define "mosquitto.labels" -}}
{{ include "mosquitto.selectorLabels" . }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | quote }}
{{- end -}}

{{- define "mosquitto.tlsSecret" -}}
{{- .Values.traefik.tls.secretName | default (printf "%s-tls" (include "mosquitto.fullname" .)) -}}
{{- end -}}

{{- define "mosquitto.authSecret" -}}
{{- .Values.auth.existingSecret | default (printf "%s-auth" (include "mosquitto.fullname" .)) -}}
{{- end -}}

{{- define "mosquitto.image" -}}
{{- printf "%s:%s" .Values.image.repository (.Values.image.tag | default (printf "%s-alpine" .Chart.AppVersion)) -}}
{{- end -}}

{{- define "mosquitto.containerSecurityContext" -}}
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
capabilities: { drop: [ALL] }
{{- end -}}

{{- define "mosquitto.websocketsSecureHost" -}}
{{- required "traefik.websocketsSecure.host or traefik.tls.host is required" (.Values.traefik.websocketsSecure.host | default .Values.traefik.tls.host) -}}
{{- end -}}

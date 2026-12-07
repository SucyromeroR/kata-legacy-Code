variable "region" {
  type    = string
  default = "us-east-1"
}

variable "name" {
  description = "Prefijo de los recursos."
  type        = string
  default     = "legacy2modern-demo"
}

variable "frontend_origin" {
  description = "Origen del frontend permitido por CORS."
  type        = string
  default     = "https://legacy2modern.example.com"
}

variable "budget_email" {
  description = "Correo que recibe la alerta de presupuesto."
  type        = string
  default     = "alertas@example.com"
}

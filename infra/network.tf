module "network" {
  source = "./modules/network"

  project    = var.project
  region     = var.region
  enable_nat = var.enable_nat
}

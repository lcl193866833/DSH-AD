// 把 dsh-ad 的领域服务暴露成包内子路径，供 bundle patch 按包名引用。
// 相对路径从 panel/lib 出发：../../src/plugins/ → dsh-ad/src/plugins/
export { default } from '../../src/plugins/pentest-service.ts'

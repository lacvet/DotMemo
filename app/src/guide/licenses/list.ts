/** 움직이는 설명서 안에 들어가는 오픈소스와 글꼴. 설명서와 앱의 라이선스 목록이 함께 쓴다. file은 app/에서 찾는다 */
export const GUIDE_LICENSES: readonly {
	name: string
	license: string
	file: string
}[] = [
	{ name: 'rrweb', license: 'MIT', file: 'src/guide/licenses/rrweb.txt' },
	{
		name: 'rrweb에 함께 든 것',
		license: 'MIT',
		file: 'src/guide/licenses/rrweb-parts.txt'
	},
	{ name: 'tinykeys', license: 'MIT', file: 'node_modules/tinykeys/LICENSE' },
	{ name: 'Lucide', license: 'ISC', file: 'node_modules/lucide/LICENSE' },
	{
		name: 'IBM Plex Sans KR (쓰인 글자만 담고 이름을 바꿈)',
		license: 'OFL-1.1',
		file: 'src/renderer/public/licenses/IBM-Plex-Sans-KR-OFL.txt'
	}
]

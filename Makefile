.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara708 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara708 demo

grafico:
	./bin/ara708 grafico > assets/grafico.svg

serve:
	./bin/ara708 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara708 grafico > /tmp/ara708-grafico-check.svg
	diff assets/grafico.svg /tmp/ara708-grafico-check.svg
	./bin/ara708 demo > /dev/null

clean:
	rm -rf node_modules dist

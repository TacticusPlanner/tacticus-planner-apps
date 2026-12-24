## 1. Reported route

- [x] 1.1 `fixedParamsHandle` declares a route's fixed-list parameters; the reported route keeps their values
- [x] 1.2 `tabQueryHandle` declares the query parameter a page keeps its tab in; the reported route ends with it
- [x] 1.3 A web vitals metric is matched to the tab of its own URL, query included
- [x] 1.4 Every page with its own tabs declares them, unless each tab is already a static path

## 2. Tabs in the address

- [x] 2.1 Library › Shops (`?shop=`) and Plan › Campaign Events (`?track=`)

## 3. Tests and guidance

- [x] 3.1 One route per tab, ids and unknown tabs never reported, metrics labelled with the tab they were measured on, every tab page declared
- [x] 3.2 Style guide rule 4: page tabs live in the URL and are declared on the route

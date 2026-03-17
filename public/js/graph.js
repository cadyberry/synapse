// D3 force-directed graph visualization for Synapse
const Graph = {
  simulation: null,
  svg: null,
  container: null,

  init() {
    // Initialized lazily on first show
  },

  async show() {
    document.getElementById('editor-view').style.display = 'none';
    document.getElementById('graph-view').style.display = 'flex';

    const data = await API.getGraph();
    this.renderGraph(data);
  },

  hide() {
    document.getElementById('graph-view').style.display = 'none';
    document.getElementById('editor-view').style.display = 'flex';
    if (this.simulation) {
      this.simulation.stop();
    }
  },

  renderGraph(data) {
    const svgEl = document.getElementById('graph-svg');
    const rect = svgEl.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 600;

    // Clear previous
    svgEl.innerHTML = '';

    const svg = d3.select('#graph-svg')
      .attr('width', width)
      .attr('height', height);

    // SVG filter for glow effect
    const defs = svg.append('defs');

    // Glow filter
    const glowFilter = defs.append('filter')
      .attr('id', 'glow')
      .attr('x', '-50%')
      .attr('y', '-50%')
      .attr('width', '200%')
      .attr('height', '200%');
    glowFilter.append('feGaussianBlur')
      .attr('stdDeviation', '4')
      .attr('result', 'coloredBlur');
    const glowMerge = glowFilter.append('feMerge');
    glowMerge.append('feMergeNode').attr('in', 'coloredBlur');
    glowMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Stronger glow for hover
    const glowHover = defs.append('filter')
      .attr('id', 'glow-hover')
      .attr('x', '-50%')
      .attr('y', '-50%')
      .attr('width', '200%')
      .attr('height', '200%');
    glowHover.append('feGaussianBlur')
      .attr('stdDeviation', '8')
      .attr('result', 'coloredBlur');
    const glowHoverMerge = glowHover.append('feMerge');
    glowHoverMerge.append('feMergeNode').attr('in', 'coloredBlur');
    glowHoverMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Gradient for links
    const linkGradient = defs.append('linearGradient')
      .attr('id', 'link-gradient')
      .attr('gradientUnits', 'userSpaceOnUse');
    linkGradient.append('stop').attr('offset', '0%').attr('stop-color', '#7f6df2').attr('stop-opacity', 0.6);
    linkGradient.append('stop').attr('offset', '100%').attr('stop-color', '#4a3db0').attr('stop-opacity', 0.2);

    // Container for zoom
    const container = svg.append('g');
    this.container = container;

    // Zoom behavior
    const zoom = d3.zoom()
      .scaleExtent([0.1, 5])
      .on('zoom', (event) => container.attr('transform', event.transform));
    svg.call(zoom);

    // Count connections per node
    const connectionCount = {};
    data.nodes.forEach(n => connectionCount[n.id] = 0);
    data.links.forEach(l => {
      connectionCount[l.source] = (connectionCount[l.source] || 0) + 1;
      connectionCount[l.target] = (connectionCount[l.target] || 0) + 1;
    });

    // Force simulation
    this.simulation = d3.forceSimulation(data.nodes)
      .force('link', d3.forceLink(data.links).id(d => d.id).distance(120))
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(d => this.nodeRadius(d, connectionCount) + 10))
      .force('x', d3.forceX(width / 2).strength(0.05))
      .force('y', d3.forceY(height / 2).strength(0.05));

    // Draw links
    const links = container.append('g')
      .selectAll('line')
      .data(data.links)
      .join('line')
      .attr('stroke', '#4a3db0')
      .attr('stroke-opacity', 0.4)
      .attr('stroke-width', 1.5);

    // Animated particles along links
    const particles = container.append('g');
    this.animateParticles(particles, data.links);

    // Draw nodes
    const nodeGroup = container.append('g')
      .selectAll('g')
      .data(data.nodes)
      .join('g')
      .style('cursor', 'pointer')
      .call(d3.drag()
        .on('start', (event, d) => {
          if (!event.active) this.simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          if (!event.active) this.simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }));

    // Node outer glow ring
    nodeGroup.append('circle')
      .attr('r', d => this.nodeRadius(d, connectionCount) + 4)
      .attr('fill', 'none')
      .attr('stroke', d => d.exists !== false ? '#7f6df2' : '#555')
      .attr('stroke-width', 1)
      .attr('stroke-opacity', 0.3)
      .attr('filter', 'url(#glow)');

    // Node circle
    nodeGroup.append('circle')
      .attr('r', d => this.nodeRadius(d, connectionCount))
      .attr('fill', d => d.exists !== false ? '#7f6df2' : 'transparent')
      .attr('stroke', d => d.exists !== false ? '#9d8df4' : '#666')
      .attr('stroke-width', d => d.exists !== false ? 2 : 1.5)
      .attr('stroke-dasharray', d => d.exists !== false ? 'none' : '4,3')
      .attr('filter', 'url(#glow)');

    // Active note pulse
    nodeGroup.filter(d => d.path === Sidebar.activePath)
      .append('circle')
      .attr('r', d => this.nodeRadius(d, connectionCount) + 8)
      .attr('fill', 'none')
      .attr('stroke', '#7f6df2')
      .attr('stroke-width', 2)
      .attr('opacity', 0)
      .style('animation', 'none')
      .each(function() {
        const el = d3.select(this);
        function pulse() {
          el.attr('opacity', 0.6)
            .attr('r', function() {
              return +d3.select(this.parentNode).select('circle').attr('r') + 4;
            })
            .transition()
            .duration(1500)
            .attr('opacity', 0)
            .attr('r', function() {
              return +d3.select(this.parentNode).select('circle').attr('r') + 16;
            })
            .on('end', pulse);
        }
        pulse();
      });

    // Labels
    nodeGroup.append('text')
      .text(d => d.id.includes('/') ? d.id.split('/').pop() : d.id)
      .attr('dy', d => this.nodeRadius(d, connectionCount) + 14)
      .attr('text-anchor', 'middle')
      .attr('fill', d => d.exists !== false ? '#c0b8f0' : '#777')
      .attr('font-size', '11px')
      .attr('font-family', 'var(--font-sans)')
      .attr('pointer-events', 'none')
      .attr('filter', 'url(#glow)');

    // Hover effects
    nodeGroup
      .on('mouseover', function(event, d) {
        d3.select(this).selectAll('circle')
          .attr('filter', 'url(#glow-hover)');
        d3.select(this).select('text')
          .attr('fill', '#fff')
          .attr('font-size', '13px');
        // Highlight connected links
        links
          .attr('stroke', l => (l.source === d || l.target === d) ? '#7f6df2' : '#4a3db0')
          .attr('stroke-opacity', l => (l.source === d || l.target === d) ? 0.8 : 0.2)
          .attr('stroke-width', l => (l.source === d || l.target === d) ? 2.5 : 1.5);
      })
      .on('mouseout', function() {
        d3.select(this).selectAll('circle')
          .attr('filter', 'url(#glow)');
        d3.select(this).select('text')
          .attr('fill', d => d.exists !== false ? '#c0b8f0' : '#777')
          .attr('font-size', '11px');
        links
          .attr('stroke', '#4a3db0')
          .attr('stroke-opacity', 0.4)
          .attr('stroke-width', 1.5);
      })
      .on('click', (event, d) => {
        if (d.exists !== false) {
          App.openNote(d.path);
        } else {
          App.openNoteByName(d.id);
        }
      });

    // Tick
    this.simulation.on('tick', () => {
      links
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);

      nodeGroup.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    // Center the view
    svg.call(zoom.transform, d3.zoomIdentity.translate(0, 0).scale(1));
  },

  nodeRadius(d, connectionCount) {
    const count = connectionCount[d.id] || 0;
    return Math.min(Math.max(6, 4 + count * 3), 18);
  },

  animateParticles(container, links) {
    // Create floating particles along links
    const particleData = links.map((l, i) => ({ link: l, index: i, offset: Math.random() }));

    const dots = container.selectAll('circle')
      .data(particleData)
      .join('circle')
      .attr('r', 1.5)
      .attr('fill', '#7f6df2')
      .attr('opacity', 0.6)
      .attr('filter', 'url(#glow)');

    function animate() {
      dots.transition()
        .duration(3000)
        .ease(d3.easeLinear)
        .attrTween('cx', d => {
          return t => {
            const s = d.link.source;
            const e = d.link.target;
            if (!s.x || !e.x) return 0;
            const progress = (t + d.offset) % 1;
            return s.x + (e.x - s.x) * progress;
          };
        })
        .attrTween('cy', d => {
          return t => {
            const s = d.link.source;
            const e = d.link.target;
            if (!s.y || !e.y) return 0;
            const progress = (t + d.offset) % 1;
            return s.y + (e.y - s.y) * progress;
          };
        })
        .on('end', function() {
          // Loop
          d3.select(this).call(animate);
        });
    }

    dots.each(function() {
      d3.select(this).call(animate);
    });
  }
};
